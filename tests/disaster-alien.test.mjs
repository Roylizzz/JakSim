import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { initMath } from '../src/core/math.js';
import { createResourceRegistry } from '../src/core/resource-registry.js';
import { createTerrainEngine } from '../src/world/terrain-engine.js';
import { ALIEN_PROFILES } from '../src/disaster/alien-profiles.js';
import { createTripodEntity } from '../src/disaster/tripod-rig.js';
import { createTripodVisual } from '../src/disaster/tripod-mesh.js';
import { createSingularityProjectiles } from '../src/disaster/alien-projectile.js';
import { dispatchFootContact, padDistance } from '../src/disaster/alien-foot-contact.js';
import {
  alienVolumePlan, alienRingsAt, alienSourcesAt, sinkPressureDrop,
  strideVolumePlan, createStridePool, strideIngest, strideSourcesAt,
} from '../src/disaster/alien-volume.js';
import { volumeLayout } from '../src/disaster/meteor-field.js';
import { createAlienAudio } from '../src/disaster/alien-audio.js';
import { createOptics } from '../src/disaster/optics.js';
import { craterUniforms } from '../src/disaster/crater-shader.js';
import { createSimulation, DISASTERS } from '../src/disaster/simulation.js';
import { createTerrain } from '../src/disaster/terrain.js';
import { createDebris } from '../src/disaster/debris.js';
import { createStructures } from '../src/disaster/structures.js';
import { createDamageView } from '../src/disaster/damage-view.js';
import { createEffects } from '../src/disaster/effects.js';
import { createAlienIncursion } from '../src/disaster/alien-incursion.js';

function makeBuilding(id, fid, x0, z0, x1, z1, y0, y1) {
  return {
    id, fid,
    x: (x0 + x1) * 0.5, z: (z0 + z1) * 0.5,
    x0, z0, x1, z1, y0, y1,
    rings: [[[x0, z0], [x1, z0], [x1, z1], [x0, z1]]],
    rec: { id, typ: 'office', m: 'concrete', lv: Math.max(1, Math.round((y1 - y0) / 3.5)) },
  };
}

test('Archetypes, Froude scaling, and deletion of legacy elastic laser beam', () => {
  assert.equal(fs.existsSync(new URL('../src/disaster/alien-beam.js', import.meta.url)), false, 'legacy elastic laser alien-beam.js must be deleted');
  const c = ALIEN_PROFILES.colossus, t = ALIEN_PROFILES.titan, inc = ALIEN_PROFILES.incursion;
  assert.equal(c.tripodHeight, 200);
  assert.equal(t.tripodHeight, 450);
  assert.equal(inc.tripodHeight, 450);
  assert.equal(inc.tripodCount, 3);
  assert.ok(t.legLen > c.legLen && t.swingDur > c.swingDur && t.turnRate < c.turnRate, 'Titan must exhibit heavier Froude inertia than Colossus');
  assert.ok(t.footPadR > c.footPadR && t.crushH > c.crushH && t.domeRx > c.domeRx);
  assert.ok(DISASTERS.colossus?.alien && DISASTERS.titan?.alien && DISASTERS.incursion?.alien, 'all three v3 archetypes must register in DISASTERS');
});

test('Colossal Tripod 9-state machine, 7-stage leg lifecycle, PBD stability, crush vs avoid, and seeded variance', () => {
  const crushableMidrise = makeBuilding('mid-1', 10, 40, -16, 64, 16, 0, 42.0);
  const supertall = makeBuilding('super-1', 11, 140, -24, 180, 24, 0, 220.0);
  const buildings = [crushableMidrise, supertall];

  function runSim(seed) {
    const events = [];
    let nextRift = 1;
    const rig = createTripodEntity(ALIEN_PROFILES.colossus, { x: 0, y: 0, z: 0 }, seed, 0, {
      groundAt: () => 0,
      queryBuildings: (x, z, r) => buildings.filter(b =>
        b.x1 >= x - r && b.x0 <= x + r && b.z1 >= z - r && b.z0 <= z + r),
      inside: () => true,
      isRiftVoid: () => false,
      scoreTarget: (x, z) => (Math.hypot(x - 320, z - 40) < 180 ? 5 : 1),
      onAnomaly: (_st, x, _y, z) => events.push({ kind: 'anomaly', x: +x.toFixed(1), z: +z.toFixed(1) }),
      onLightningStrike: (_st, b) => events.push({ kind: 'lightning', primary: !!b.primary }),
      onHeave: (_st, _x, _z, _r, amp) => { if (amp > 0.5 && !events.some(e => e.kind === 'heave')) events.push({ kind: 'heave' }); },
      onFracture: () => events.push({ kind: 'fracture' }),
      onLegBreach: (_st, idx) => events.push({ kind: 'leg_breach', idx }),
      onBodyBreach: () => events.push({ kind: 'body_breach' }),
      onSettle: () => events.push({ kind: 'settle' }),
      onHorn: () => events.push({ kind: 'horn' }),
      onFootContact: c => events.push({ kind: 'contact', leg: c.leg, x: +c.x.toFixed(2), z: +c.z.toFixed(2) }),
      onChargeStart: () => events.push({ kind: 'charge' }),
      onProjectileLaunch: () => events.push({ kind: 'proj_launch' }),
      onProjectileImpact: (_st, rx, _ry, rz) => { const id = nextRift++; events.push({ kind: 'proj_impact', id, rx: +rx.toFixed(1), rz: +rz.toFixed(1) }); return id; },
      onRiftCollapse: (_st, id) => events.push({ kind: 'rift_collapse', id }),
    });

    assert.equal(rig.state.phase, 'ATMOSPHERIC_ANOMALY', 'must begin submerged in ATMOSPHERIC_ANOMALY');
    assert.equal(rig.state.submerged, true);
    assert.equal(rig.state.emergeK, 0);

    // Colossus (crushH = 76 m) steps directly onto a 42 m midrise to crush it, but slides clear of a 220 m supertall.
    const spotCrush = rig.resolveFootSpot(52, 0);
    assert.ok(spotCrush.x >= crushableMidrise.x0 && spotCrush.x <= crushableMidrise.x1, 'crushable building <= crushH must remain a valid foothold');
    const spotAvoid = rig.resolveFootSpot(160, 0);
    const inSuper = spotAvoid.x > supertall.x0 && spotAvoid.x < supertall.x1 && spotAvoid.z > supertall.z0 && spotAvoid.z < supertall.z1;
    assert.ok(!inSuper, 'supertall tower > crushH must be avoided by foot placement');

    const phasesSeen = new Set([rig.state.phase]);
    const legCyclesSeen = new Set();
    let sawProjectileInFlight = false;
    let sawRoamAfterAttack = false;
    let firstImpactTick = -1;
    for (let i = 0; i < 6400; i++) {
      rig.step(1 / 60);
      phasesSeen.add(rig.state.phase);
      for (let li = 0; li < 3; li++) legCyclesSeen.add(rig.state.legs[li].cycle);
      if (rig.state.projectile.active) sawProjectileInFlight = true;
      if (firstImpactTick < 0 && events.some(e => e.kind === 'proj_impact')) firstImpactTick = i;
      if (rig.state.attacksDone >= 1 && rig.state.phase === 'ROAMING') {
        sawRoamAfterAttack = true;
        if (rig.state.metrics.steps >= 5) break;
      }
    }
    return { rig, events, phasesSeen, legCyclesSeen, sawProjectileInFlight, sawRoamAfterAttack, firstImpactTick };
  }

  const runA = runSim(424242);
  const runB = runSim(424242);
  const runC = runSim(987654);

  // Bit-identical determinism for identical seeds
  assert.deepEqual(runA.events, runB.events, 'identical seeds must produce bit-identical emergence, footsteps, and projectile attacks');
  assert.equal(runA.rig.state.pelvis.x, runB.rig.state.pelvis.x);

  // Seeded procedural variation across different seeds
  assert.ok(runA.firstImpactTick > 0 && runC.firstImpactTick > 0);
  assert.notEqual(runA.firstImpactTick, runC.firstImpactTick, 'different seeds must produce distinct attack timings');
  assert.notEqual(runA.rig.state.pelvis.x, runC.rig.state.pelvis.x, 'different seeds must produce distinct autonomous roaming paths');

  // Exact 9-state traversal and physical emergence sequence
  for (const ph of ['ATMOSPHERIC_ANOMALY', 'LIGHTNING', 'EMERGENCE', 'AWAKENING', 'ROAMING', 'OBSERVING', 'CHARGING', 'SINGULARITY_DISCHARGE', 'RECOVERY']) {
    assert.ok(runA.phasesSeen.has(ph), `expected Tripod to traverse phase ${ph}`);
  }
  const idxOf = k => runA.events.findIndex(e => e.kind === k);
  assert.ok(idxOf('anomaly') >= 0 && idxOf('lightning') > idxOf('anomaly'), 'anomaly precedes lightning');
  assert.ok(idxOf('heave') > idxOf('lightning') && idxOf('fracture') > idxOf('heave'), 'lightning precedes heave and fracture');
  assert.ok(idxOf('leg_breach') >= idxOf('fracture') && idxOf('body_breach') > idxOf('leg_breach') && idxOf('settle') > idxOf('body_breach'), 'physical subterranean breach order');
  assert.ok(idxOf('proj_launch') > idxOf('charge') && idxOf('proj_impact') > idxOf('proj_launch'), 'discrete projectile launch -> impact order');

  // 7-stage leg lifecycle, hard foot lock, 7-node PBD chain validity, recoil, persistence
  for (const stg of ['SUPPORT', 'UNLOAD', 'LIFT', 'SWING', 'APPROACH', 'CONTACT', 'WEIGHT_TRANSFER']) {
    assert.ok(runA.legCyclesSeen.has(stg), `expected leg lifecycle stage ${stg}`);
  }
  assert.ok(runA.sawProjectileInFlight, 'discrete singularity projectile must travel through world space before impact');
  assert.ok(runA.rig.state.metrics.minAnchoredDuringRoam >= 2, 'at least 2 of 3 feet must stay anchored while roaming');
  assert.ok(runA.rig.state.metrics.maxFootSlip < 0.05, `planted foot slip (${runA.rig.state.metrics.maxFootSlip.toFixed(4)} m) must stay < 0.05 m`);
  for (let li = 0; li < 3; li++) {
    const leg = runA.rig.state.legs[li];
    assert.ok(leg.joints?.j0 && leg.joints?.j1 && leg.joints?.j2 && leg.joints?.j3, 'each leg must maintain rigid 3-link joints');
    assert.equal(leg.segLens.length, 3, 'each leg must carry 3 fixed segment lengths');
    assert.ok(runA.rig.state.metrics.maxSegLenErr < 1e-4, `rigid leg segment error (${runA.rig.state.metrics.maxSegLenErr}) must stay < 1e-4 m`);
  }
  assert.ok(runA.rig.state.metrics.recoilPeak > 5, 'singularity projectile discharge must apply physical backward recoil');
  assert.ok(runA.sawRoamAfterAttack && runA.rig.state.done === false, 'Tripod must remain persistent and resume roaming');
});

test('Singularity projectile uniforms, Froude inward + stride fluid pools, and menacing Alien DSP audio', () => {
  // 1) Discrete projectile uniform bridge
  const resources = createResourceRegistry();
  const scope = resources.createScope('alien-proj-test');
  const scene = new THREE.Scene();
  const uRiftProj = Array.from({ length: 4 }, () => new THREE.Vector4());
  const ctxProj = { scene, GRADE: { uniforms: { uRiftProj: { value: uRiftProj } } } };
  const projMgr = createSingularityProjectiles(ctxProj, scope);
  const mockUnit = {
    rig: {
      state: {
        projectile: { active: true, id: 1, x: 50, y: 120, z: -30, vx: 120, vy: -140, vz: 60, radius: 6.5, age: 0.4, wakeLen: 75 },
      },
    },
  };
  projMgr.sync([mockUnit], 1.0);
  assert.equal(uRiftProj[0].x, 50);
  assert.equal(uRiftProj[0].w, 6.5);
  assert.ok(uRiftProj[1].w > 0, 'active projectile must populate GRADE uRiftProj wake length');
  mockUnit.rig.state.projectile.active = false;
  projMgr.sync([mockUnit], 1.2);
  assert.equal(uRiftProj[0].w, 0, 'inactive projectile must clear GRADE uRiftProj radius');

  // 2) Fluid layout, Froude sink scaling, purely inward rift sources & tri-lobe stride sources
  assert.equal(volumeLayout(false).slots, 4, 'desktop fluid solver must allocate 4 slots (rifts + stride + protected aftermath)');
  assert.equal(volumeLayout(true).slots, 1, 'mobileLite fluid solver must stay at 1 shared slot');
  assert.ok(sinkPressureDrop(84, 1) > sinkPressureDrop(42, 1) && sinkPressureDrop(42, 1) > sinkPressureDrop(13.5, 1), 'Dirichlet pressure drop must scale with dome radius');
  const fakeRift = {
    id: 1, x: 0, z: 0, groundY: 0, seed: 123,
    targetRx: 42, targetRy: 32, Rx: 42, Ry: 32, ringOuterR: 96,
    strength: 1.0, spinSign: 1, collapsing: false, collapsePinch: 0,
    spec: ALIEN_PROFILES.colossus,
  };
  const plan = alienVolumePlan(fakeRift);
  assert.equal(plan.alien, true);
  assert.equal(plan.C.buoyancy, 0);
  assert.equal(alienRingsAt().front, null);
  const scratch = Array.from({ length: 8 }, () => ({}));
  const nSrc = alienSourcesAt(plan, 2.0, scratch, fakeRift);
  assert.equal(nSrc, 8);
  for (let i = 0; i < nSrc; i++) {
    assert.ok(scratch[i].x * scratch[i].vx + scratch[i].z * scratch[i].vz < 0, `alien fluid source ${i} must pull inward`);
  }

  const contact = {
    x: 20, y: 0, z: -10, yaw: 0.4, padR: 24, loadK: 0.9, vy: -8, material: 'concrete', H: 450, scaleK: 11.8, seed: 7,
    crushedPos: [{ x: 24, z: -6, h: 65, id: 'b1' }, { x: 16, z: -12, h: 30, id: 'b2' }, { x: 28, z: -14, h: 12, id: 'b3' }],
  };
  const sPlan = strideVolumePlan(contact);
  assert.equal(sPlan.stride, true);
  const pool = createStridePool();
  const added = strideIngest(pool, contact, 10.0, 0, sPlan.L * 0.44, sPlan.L / 96, 10.0);
  assert.equal(added, 3, 'strideIngest must emit 1 wall jet + up to 2 tallest crushed building plumes');
  const nStride = strideSourcesAt(pool, 10.5, sPlan.cx, 0, sPlan.cz, scratch);
  assert.equal(nStride, 3);
  assert.equal(scratch.filter((s, idx) => idx < nStride && s.kind === 1).length, 1);
  assert.equal(scratch.filter((s, idx) => idx < nStride && s.kind === 0).length, 2);

  // 3) Dedicated Alien DSP Audio Engine (mock WebAudio graph, zero meteor/nuclear reuse)
  const makeParam = v => ({ value: v, setTargetAtTime(nv) { this.value = nv; } });
  const mockAc = {
    currentTime: 0,
    createBuffer: (ch, len, rate) => {
      const data = new Float32Array(len);
      return { length: len, duration: len / rate, getChannelData: () => data };
    },
    createBufferSource: () => ({
      buffer: null, loop: false, loopStart: 0, playbackRate: makeParam(1), onended: null,
      connect() {}, disconnect() {}, start() {}, stop() {},
    }),
    createGain: () => ({ gain: makeParam(1), context: mockAc, connect() {}, disconnect() {} }),
  };
  const mockMix = {
    context: mockAc,
    frame: { camX: 0, earY: 60, camZ: 250, rightX: 1, rightZ: 0, fwdX: 0, fwdZ: -1, zNorm: 1 },
    state: { wetK: 0, canyonH: 30, nightK: 0 },
    createVoice: () => ({ input: { context: mockAc }, update() {}, dispose() {} }),
  };
  const fakeSim = { time: 0 };
  const audio = createAlienAudio({ audio: { spatialMix: mockMix } }, fakeSim);
  audio.arrival(0, 0, 0, 1);
  audio.lightning({ x: 0, y: 0, z: 0, intensity: 1, primary: true, seed: 3 });
  for (const stg of ['pressure', 'fracture', 'breach', 'struggle', 'settle']) audio.emergeStage(stg, 0, 0, 0, 11.8);
  audio.horn({ pelvis: { x: 0, y: 300, z: 0 }, scaleK: 11.8, seed: 9 });
  audio.gait('u1', { pelvis: { x: 0, y: 300, z: 0 }, scaleK: 11.8, seed: 9, emergeK: 1, speed: 12, loadShift: 0.7, chargeK: 0, gaitPhase: 0.2, spec: ALIEN_PROFILES.titan });
  assert.equal(audio.stats().gaitVoices, 1, 'alienGait must spawn persistent per-unit biomechanical drone');
  audio.legLift('u1', 0, 10, 0, 10, 11.8);
  audio.footContact({ x: 10, y: 0, z: 10, loadK: 0.9, scaleK: 11.8, leg: 0, seed: 9, time: 0, crushed: ['b1', 'b2'] });
  audio.charge('u1', 0, 280, 0, 3.0, 11.8);
  assert.ok(audio.duck() > 0.7, 'charging weapon must duck ambient city bed');
  audio.projectile(1, { active: true, x: 0, y: 180, z: 100, vx: 0, vy: -120, vz: 180, radius: 8.6 });
  assert.equal(audio.stats().projectiles, 1, 'active singularity projectile must spawn spatial Doppler transit voice');
  audio.riftOpen(1, 0, 0, 0, 1.2, 84);
  fakeSim.time = 0.05;
  audio.step(true);
  assert.equal(audio.stats().maelstroms, 1, 'riftOpen must start inward suction maelstrom voice');
  audio.riftUpdate(1, 1.0, 84, 'absorbing');
  audio.riftCollapse(1, 0, 0, 0, 1.2);
  assert.equal(audio.stats().maelstroms, 0, 'riftCollapse must abruptly cut maelstrom voice before vacuum termination');
  assert.ok(audio.stats().voices <= 14, 'alien audio must respect hard concurrency cap');
  audio.removeUnit('u1');
  assert.equal(audio.stats().gaitVoices, 0, 'removeUnit must release continuous gait voice');
  audio.reset();
  assert.equal(audio.stats().voices, 0);

  resources.disposeAll();
});

test('Full v3 integration: subterranean heave/fissures/pooled footprints, tri-lobe crush, tremor, inward absorption, Class III pack, and 0 unpatched coverage', async t => {
  const resources = createResourceRegistry();
  const terrainEngine = createTerrainEngine({ mode: 'flat' });
  const baseY = terrainEngine.getBaseY(0, 0);
  const scene = new THREE.Scene();
  const bEast = makeBuilding('b-east', 1, 56, -12, 74, 12, baseY, baseY + 38);
  const bWest = makeBuilding('b-west', 2, -74, -12, -56, 12, baseY, baseY + 38);
  const bUnderFoot = makeBuilding('b-foot', 3, 196, -6, 208, 6, baseY, baseY + 28);
  const bSuper = makeBuilding('b-super', 4, 198, -4, 206, 4, baseY, baseY + 240);
  const worldBldgs = [bEast, bWest, bUnderFoot, bSuper];

  const ctx = {
    scene,
    resources,
    terrain: terrainEngine,
    getGroundY: terrainEngine.getGroundY,
    CFG: { mobileLite: false },
    REDUCED: false,
    state: { _loopFaultCount: 0, cam: (() => { const c = new THREE.PerspectiveCamera(45, 1.6, 1, 5000); c.position.set(0, 180, 320); return c; })() },
    CAM: { cur: { x: 0, y: 0, z: 0 } },
    GRADE: {
      uniforms: {
        uEntryLight: { value: new THREE.Vector4() },
        uImpactFront: { value: new THREE.Vector4() },
        uImpactParams: { value: new THREE.Vector4() },
        uEntryFlow: { value: new THREE.Vector4() },
        uRiftCount: { value: 0 },
        uRift: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) },
        uRiftProj: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) },
        uAirKeep: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) },
        uFlashLight: { value: new THREE.Vector4() },
        uFlashK: { value: 0 },
      },
    },
    analyticalPicker: {
      sync() {},
      setSupportedHeight() {},
      buildingsInBox(x0, z0, x1, z1) {
        return worldBldgs.filter(b => b.x1 >= x0 && b.x0 <= x1 && b.z1 >= z0 && b.z0 <= z1);
      },
      hasParts: () => false,
    },
    SX0: -1200, SX1: 1200, SZ0: -1200, SZ1: 1200,
    FT: [],
  };
  initMath(ctx);

  const sim = createSimulation(ctx);
  sim.inside = () => true;
  sim.query = (x, z, r) => worldBldgs.filter(b => b.x1 >= x - r && b.x0 <= x + r && b.z1 >= z - r && b.z0 <= z + r);

  const terrain = createTerrain(ctx, sim);
  const debris = await createDebris(ctx, sim, { lazyPhysics: true });
  const structures = createStructures(ctx, sim);
  const damageView = createDamageView(ctx, sim);
  const effects = createEffects(ctx, sim);
  const optics = createOptics(ctx, sim);
  const alien = createAlienIncursion(ctx, sim);
  sim.install('terrain', terrain);
  sim.install('debris', debris);
  sim.install('structures', structures);
  sim.install('damageView', damageView);
  sim.install('effects', effects);
  sim.install('optics', optics);
  sim.install('alien', alien);

  t.after(() => {
    sim.dispose();
    resources.disposeAll();
  });

  // 1) Subterranean heave, radial fractures, emergence upheaval crater & pooled tri-lobe footprints
  terrain.heave('test-h', 0, 0, 80, 12);
  assert.ok(ctx.getGroundY(0, 0) > baseY + 9.0, 'terrain.heave must elevate CPU ground height coherently with GPU uHeave');
  assert.ok(craterUniforms(ctx).uHeave.value[3] > 11.5);
  terrain.heave('test-h', 0, 0, 80, 0);
  assert.ok(Math.abs(ctx.getGroundY(0, 0) - baseY) < 1e-4, 'releasing heave must restore base ground height');

  terrain.fracture({ id: 'test-fx', x: 0, z: 0, R: 60, seed: 42, count: 6, len: 80, openDur: 1.5 });
  terrain.emergenceBreach({ id: 'test-breach', x: -300, y: baseY, z: -300, R: 45, depth: 10, seed: 99 });
  terrain.flush();
  assert.ok(ctx.getGroundY(-300, -300) < baseY - 6, 'emergenceBreach must leave a persistent depression');

  // Stress-test 35 footprints: must pool cleanly without ever evicting the primary emergence crater
  for (let i = 0; i < 35; i++) {
    terrain.footprint({
      unitId: 'u1', leg: i % 3, time: i * 1.2,
      x: 400 + i * 18, y: baseY, z: -200, yaw: i * 0.5, padR: 20, loadK: 0.9, material: 'asphalt',
    });
  }
  terrain.flush();
  assert.ok(ctx.getGroundY(-300, -300) < baseY - 6, 'pooled footprints must NEVER evict emergence or rift primary craters');

  // 2) Tri-lobe FootContact crushes <= crushH building, ignores > crushH supertall, and emits additive camera tremor
  const fc = dispatchFootContact(ctx, sim, {
    unitId: 'u1', seed: 11, leg: 0, time: 1.0,
    x: 202, y: baseY, z: 0, nx: 0, ny: 1, nz: 0, yaw: 0,
    padR: 16, lobes: 3, vy: -8, load: 14000, loadK: 0.75, material: 'asphalt',
    duration: 2.2, crushH: 76, scaleK: 5.26, H: 200, kind: 'colossus',
  });
  assert.ok(fc.crushed.includes('b-foot'), 'FootContact must crush building inside tri-lobe pad');
  assert.ok(!fc.crushed.includes('b-super'), 'FootContact must not crush supertall > crushH');
  assert.ok(padDistance(fc, 202 + 15, 0) <= 0, 'claw tip at 0 deg must lie inside tri-lobe pad');
  assert.ok(padDistance(fc, 202 + 15 * Math.cos(Math.PI / 3), 15 * Math.sin(Math.PI / 3)) > 0, 'inter-claw webbing must lie outside tri-lobe pad');
  const tr = { a: 0, b: 0, roll: 0, pitch: 0 };
  optics.tremors.sample(sim.time + 0.12, 202, 0, tr, 1);
  assert.ok(Math.hypot(tr.a, tr.b, tr.roll) > 0, 'FootContact must inject additive camera tremor');
  const trRed = { a: 0, b: 0, roll: 0, pitch: 0 };
  optics.tremors.sample(sim.time + 0.12, 202, 0, trRed, 0.25);
  assert.ok(Math.hypot(trRed.a, trRed.b) < Math.hypot(tr.a, tr.b), 'REDUCED scale must damp tremor amplitude');

  // 3) Launch Class I Colossus and verify 0 unpatched coverage
  assert.equal(sim.publishImplosion, undefined);
  assert.ok(sim.launch('colossus', { x: 0, y: baseY, z: 0 }, 7777));
  const vis = createTripodVisual(ctx, resources.createScope('tripod-vis-check'), alien.units[0].rig);
  vis.sync(0.1);
  const cov = damageView.coverage(scene);
  assert.equal(cov.total.unpatched || 0, 0, 'every v3 Alien mesh must be named disaster-* so coverage() reports 0 unpatched');

  // 4) Independent inward gravity stage: ZERO fronts, ZERO fires, ZERO vents, inward dx, ejecta-free sinkhole
  sim.applyAlienGravityStage({
    id: 'test-rift', size: 'colossus', seed: 1234, time: sim.time,
    x: 0, y: baseY, z: 0, vx: 0, vy: 0, vz: 0, fid: -1,
    alien: true, implode: true, spinSign: 1, secondary: false, water: false,
    crater: 48, depth: 16, reach: 520, outer: 640, speed: 300, strength: 1.0, radius: 42,
  });
  for (let i = 0; i < 40; i++) sim.advanceFrame(1 / 60);
  assert.equal(sim.stats().fronts, 0);
  assert.equal(effects.stats().fires, 0);
  assert.equal(effects.stats().vents, 0);
  const recEast = sim.ledger.entities.get('b-east');
  const recWest = sim.ledger.entities.get('b-west');
  assert.ok(recEast && recWest);
  assert.ok(recEast.dx < -0.5 && recWest.dx > 0.5, 'buildings must lean/pull strictly INWARD toward singularity');
  terrain.flush();
  assert.ok(ctx.getGroundY(0, 0) < baseY - 10, 'implosion sinkhole center must subside');
  assert.ok(ctx.getGroundY(48 * 1.35, 0) <= baseY + 0.001, 'implosion sinkhole must have zero raised outward ejecta rim');

  // 5) Debris void absorption & sim.field() inward + tangential swirl wind
  sim.gravityWells.push({
    id: 'test-well', x: 0, y: baseY + 10, baseY, z: 0, Rx: 42, Ry: 32, horizonR: 42, coreR: 48, pullRadius: 420, pullG: 96, spinSign: 1, strength: 1.0, active: true,
  });
  debris.spawn({ x: 18, y: baseY + 5, z: 0, vx: 0, vy: 0, vz: 0, sx: 1, sy: 1, sz: 1, material: 'concrete', color: 0x999999, seed: 100 });
  const beforeConsumed = debris.stats().consumed;
  for (let i = 0; i < 18; i++) debris.step(1 / 60);
  assert.ok(debris.stats().consumed > beforeConsumed, 'debris entering the void must be absorbed');
  const fOut = {};
  sim.field(100, 0, fOut);
  assert.ok(fOut.wx < 0 && Math.abs(fOut.wz) > 0, 'sim.field() must emit inward radial + tangential swirl wind');

  // 6) Class III Titan Incursion spawns 3 independent 450 m Titans with staggered timing
  sim.reset();
  assert.ok(sim.launch('incursion', { x: 0, y: baseY, z: 0 }, 9999));
  assert.equal(alien.units.length, 3, 'Class III Titan Incursion must spawn 3 independent Titans');
  const seeds = new Set(alien.units.map(u => u.rig.state.seed));
  assert.equal(seeds.size, 3, 'each Titan in an incursion must have a unique seed');
  assert.ok(alien.units.every(u => u.rig.state.H >= 420 && u.rig.state.H <= 480), 'all three incursion Titans must be ~450 m kaiju scale');
  assert.equal(new Set(alien.units.map(u => Math.round(u.rig.state.H * 10))).size, 3, 'incursion Titans must have distinct organic heights, not cloned geometry');

  // 7) Clean reset clears everything
  sim.reset();
  assert.equal(alien.units.length, 0);
  assert.equal(sim.gravityWells.length, 0);
  assert.equal(ctx.GRADE.uniforms.uRiftCount.value, 0);
  assert.equal(ctx.GRADE.uniforms.uRiftProj.value[0].w, 0);
  assert.equal(craterUniforms(ctx).uVoidCount.value, 0);
  assert.equal(craterUniforms(ctx).uHeave.value[3], 0);
});
