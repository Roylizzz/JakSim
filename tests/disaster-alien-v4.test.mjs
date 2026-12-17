import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createResourceRegistry } from '../src/core/resource-registry.js';
import { createTerrainEngine } from '../src/world/terrain-engine.js';
import { ALIEN_PROFILES } from '../src/disaster/alien-profiles.js';
import {
  ALIEN_TUNING, ALIEN_TUNING_DEFAULTS, alienTuningDiff, applyAlienTuning,
  evalGravityKinematics, isolateAlienDebugLayers, resetAlienTuning, setAlienTuning,
} from '../src/disaster/alien-tuning.js';
import { alienReboundFront, alienReboundSourcesAt, alienRingsAt, alienSourcesAt, alienVolumePlan, createStridePool, riftAftermathCharacter, riftAftermathRingsAt, strideIngest, strideSourcesAt, strideVolumePlan } from '../src/disaster/alien-volume.js';
import { DUST_MATERIAL_DEFAULTS, materialKind } from '../src/disaster/dust-material.js';
import { METEOR_FIELDS, volumeLayout, createMeteorField } from '../src/disaster/meteor-field.js';
import { createTripodEntity, DEATH_VARIANTS, DEATH_STAGES, LEG_JOINT_LIMITS, wrapAngle, yxzUp, lockChainLengths } from '../src/disaster/tripod-rig.js';
import { tremorAt } from '../src/disaster/optics.js';
import { createTripodVisual, FOOT_ANKLE_HEIGHT_U } from '../src/disaster/tripod-mesh.js';
import { createAlienIncursion } from '../src/disaster/alien-incursion.js';
import { craterEdgeJS, craterUniforms, CRATER_CUT_EDGE, installCraterShader } from '../src/disaster/crater-shader.js';
import { createQuake } from '../src/disaster/quake.js';
import { createTerrain } from '../src/disaster/terrain.js';
import { createAlienVortex, evalAnomalySDF } from '../src/disaster/alien-vortex.js';
import { dispatchFootContact, surfaceMaterial } from '../src/disaster/alien-foot-contact.js';
import { createMultiphysics, ENTITY_STAGE } from '../src/disaster/multiphysics.js';
import { createFractureLattice } from '../src/disaster/fracture-lattice.js';
import { createGranularMPM } from '../src/disaster/granular-mpm.js';
import { createDebris } from '../src/disaster/debris.js';
import { bodyGeometry, createCollapses } from '../src/disaster/collapse-view.js';
import { createStructures } from '../src/disaster/structures.js';
import { createMobility } from '../src/disaster/mobility.js';
import { createProps } from '../src/disaster/props.js';
import { createAlienAudio } from '../src/disaster/alien-audio.js';
import { createSimulation } from '../src/disaster/simulation.js';
import { createDamageView } from '../src/disaster/damage-view.js';
import { buildSubdividedOwnerGeometry, createFfdLattice, stepFfdLattice, sweptHitAnomaly } from '../src/disaster/ffd-mesh.js';
import { solve } from '../src/disaster/fracture-support.js';

function makeBuilding(id, fid, x0, z0, x1, z1, y0, y1, m = 'concrete') {
  return {
    id, fid,
    x: (x0 + x1) * 0.5, z: (z0 + z1) * 0.5,
    x0, z0, x1, z1, y0, y1,
    rings: [[[x0, z0], [x1, z0], [x1, z1], [x0, z1]]],
    rec: { id, typ: 'office', m, lv: Math.max(1, Math.round((y1 - y0) / 3.5)) },
  };
}

test('v4 Rigid 3-link biomechanical IK maintains exact segment lengths (<1e-4 m) and joint stops across all 3 archetypes (zero noodle slack)', () => {
  for (const kind of ['colossus', 'titan', 'incursion']) {
    const spec = ALIEN_PROFILES[kind];
    let lastFlightDur = null;
    let peakHeave = 0, plantedAtBreach = 0;
    const rig = createTripodEntity(spec, { x: 0, y: 0, z: 0 }, 771122, 0, {
      groundAt: (x, z) => 2.5 * Math.sin(x * 0.004) + 1.5 * Math.cos(z * 0.005),
      queryBuildings: () => [],
      inside: () => true,
      isRiftVoid: () => false,
      onHeave: (_st, _x, _z, _r, amp) => { peakHeave = Math.max(peakHeave, amp); },
      onBodyBreach: (st) => { plantedAtBreach = st.legs.filter(l => l.plantedOnEmerge).length; },
      onProjectileLaunch: (_st, pr) => { lastFlightDur = pr.flightDur; },
    });
    const [L1, L2, L3] = rig.state.legLens;
    assert.ok(L1 > 0 && L2 > 0 && L3 > 0, `${kind} must define positive L1, L2, L3`);
    for (let tick = 0; tick < 3600; tick++) {
      rig.step(1 / 60);
      for (let i = 0; i < 3; i++) {
        const L = rig.state.legs[i];
        const { j0, j1, j2, j3 } = L.joints;
        const d1 = Math.hypot(j1.x - j0.x, j1.y - j0.y, j1.z - j0.z);
        const d2 = Math.hypot(j2.x - j1.x, j2.y - j1.y, j2.z - j1.z);
        const d3 = Math.hypot(j3.x - j2.x, j3.y - j2.y, j3.z - j2.z);
        assert.ok(Math.abs(d1 - L1) < 1e-4, `${kind} leg ${i} L1 drift ${Math.abs(d1 - L1)}`);
        assert.ok(Math.abs(d2 - L2) < 1e-4, `${kind} leg ${i} L2 drift ${Math.abs(d2 - L2)}`);
        assert.ok(Math.abs(d3 - L3) < 1e-4, `${kind} leg ${i} L3 drift ${Math.abs(d3 - L3)}`);
        assert.ok(L.q.az >= LEG_JOINT_LIMITS.azMin - 1e-6 && L.q.az <= LEG_JOINT_LIMITS.azMax + 1e-6);
        assert.ok(L.q.el >= LEG_JOINT_LIMITS.elMin - 1e-6 && L.q.el <= LEG_JOINT_LIMITS.elMax + 1e-6);
        assert.ok(L.q.knee >= LEG_JOINT_LIMITS.kneeMin - 1e-6 && L.q.knee <= LEG_JOINT_LIMITS.kneeMax + 1e-6);
        assert.ok(L.q.hock >= LEG_JOINT_LIMITS.hockMin - 1e-6 && L.q.hock <= LEG_JOINT_LIMITS.hockMax + 1e-6);
      }
      if (lastFlightDur != null && tick > 1500) break;
    }
    assert.ok(rig.state.metrics.maxSegLenErr < 1e-4, `${kind} maxSegLenErr must be < 1e-4 m`);
    assert.ok(peakHeave >= spec.tripodHeight * 0.055, `${kind} peak ground heave (${peakHeave} m) must visibly dome terrain`);
    assert.equal(plantedAtBreach, 3, `${kind} must deploy & lock ALL 3 legs sequentially BEFORE head breakthrough`);
    assert.ok(lastFlightDur != null && lastFlightDur >= 0.12 && lastFlightDur <= 0.35,
      `${kind} high-velocity projectile flightDur (${lastFlightDur} s) must stay in [0.12, 0.35] s`);
  }

  // Verify restored War-of-the-Worlds visual rig names all meshes disaster-* with 0 unpatched coverage
  const resources = createResourceRegistry();
  const scope = resources.createScope('tripod-v4-mesh');
  const scene = new THREE.Scene();
  const rig = createTripodEntity(ALIEN_PROFILES.colossus, { x: 0, y: 0, z: 0 }, 1234, 0);
  rig.state.submerged = false;
  rig.state.emergeK = 1;
  rig.step(1 / 60);
  const vis = createTripodVisual({ scene }, scope, rig);
  vis.sync(1.0);
  let meshCount = 0;
  vis.root.traverse(o => {
    if (o.isMesh) {
      meshCount++;
      assert.match(o.name, /^disaster[-:]/, `mesh ${o.name} must satisfy damageView disaster-* filter`);
      assert.equal(o.userData.dyn, true);
    }
  });
  assert.ok(meshCount >= 35, 'Tripod mesh hierarchy must include obsidian head, visor, nebula, cheek pods, pelvis ribs, legs, and anchor feet');
  let anchorParts = 0, jointParts = 0, visorMeshes = 0, spikeParts = 0, oldFootBoxes = 0;
  vis.root.traverse(o => {
    if (o.name === 'disaster-tripod-anchor-part') anchorParts++;
    if (o.name === 'disaster-tripod-joint-part') jointParts++;
    if (o.name === 'disaster-tripod-visor') visorMeshes++;
    if (o.name === 'disaster-tripod-spike-part') spikeParts++;
    if (o.name === 'disaster-tripod-foot-part') oldFootBoxes++;
  });
  assert.ok(anchorParts >= 9, `Tripod must render 3 sleek multi-part pointed spear tip feet (got ${anchorParts} parts)`);
  assert.equal(jointParts, 0, `Tripod must use sleek continuous curved legs without bulky boxy knee/hock drums (got ${jointParts} parts)`);
  let leg0 = null;
  vis.root.traverse(o => { if (o.name === 'disaster-tripod-leg-0') leg0 = o; });
  assert.ok(leg0, 'Tripod must render disaster-tripod-leg-0');
  const legSh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  leg0.material.onBeforeCompile(legSh);
  assert.ok(!legSh.vertexShader.includes('evalRigidLeg'), 'Leg shader must restore sleek continuous cubic-Bezier curve (not evalRigidLeg straight sticks)');
  assert.ok(legSh.vertexShader.includes('uP0 * _b0 + uP1 * _b1'), 'Leg shader must evaluate smooth cubic-Bezier curve');
  assert.equal(visorMeshes, 1, 'Tripod head must include single seamless closed coated smoked-glass helmet dome');
  let visorObj = null;
  vis.root.traverse(o => { if (o.name === 'disaster-tripod-visor') visorObj = o; });
  assert.equal(visorObj.material.transparent, false, 'Helmet dome must be physically closed/opaque-depth (never an open red transparent hole)');
  assert.equal(visorObj.material.depthWrite, true);
  rig.state.submerged = false; rig.state.emergeK = 1;
  rig.state.phase = 'ROAMING'; rig.state.chargeK = 0; rig.state.coreGlow = 1;
  vis.sync(5.0);
  assert.equal(vis.root.visible, true);
  assert.equal(visorObj.material.userData.helmetUniforms.uHCharge.value, 0, 'Internal nebula glow must stay OFF while roaming/idle');
  assert.equal(visorObj.material.userData.helmetUniforms.uHWakeFlash.value, 0);
  rig.state.phase = 'CHARGING'; rig.state.chargeK = 0.85; rig.state.coreCompressK = 0;
  vis.sync(5.5);
  assert.ok(visorObj.material.userData.helmetUniforms.uHCharge.value > 0.8, 'Internal nebula glow must ignite inside the closed dome while charging to fire');
  assert.equal(spikeParts, 0, 'legacy spear spikes must be replaced by turnaround anchor feet');
  assert.equal(oldFootBoxes, 0, 'legacy chunky foot boxes must be completely removed');
  scope.dispose();

  // Contact-driven breakable fracture lattice + strict 5-phase sequential emergence ordering + material resistance
  const lRes = createResourceRegistry();
  const lTerr = createTerrainEngine({ mode: 'flat' });
  const lScene = new THREE.Scene();
  const lCtx = {
    resources: lRes, scene: lScene, terrain: lTerr, CFG: { mobileLite: false }, U: {}, getGroundY: () => 0,
    analyticalPicker: { setSupportedHeight() {}, buildingsInBox: () => [] },
  };
  const lSim = createSimulation(lCtx);
  const lattice = createFractureLattice(lCtx, lSim);
  const stagesSeen = [];
  let maxResistance = 0;
  const eRig = createTripodEntity(ALIEN_PROFILES.colossus, { x: 0, y: 0, z: 0 }, 9911, 0, {
    groundAt: () => 0, queryBuildings: () => [], inside: () => true, isRiftVoid: () => false,
    onFracture: (_st, x, z, R, seed) => lattice.spawnLattice(1, x, 0, z, R, seed),
    onSubsurfaceStep: (_st, proxies, dt) => {
      const fb = lattice.solveSubsurfaceContacts(1, proxies, dt);
      maxResistance = Math.max(maxResistance, fb.headResistance, ...fb.legResistance);
      return fb;
    },
  });
  for (let tick = 0; tick < 1800; tick++) {
    lSim.time += 1 / 60;
    eRig.step(1 / 60);
    lattice.step(1 / 60);
    if (eRig.state.phase === 'EMERGENCE' && stagesSeen[stagesSeen.length - 1] !== eRig.state.emergeStage) {
      stagesSeen.push(eRig.state.emergeStage);
    }
    if (eRig.state.phase === 'AWAKENING') break;
  }
  assert.deepEqual(stagesSeen, ['PRESSURE', 'LEG_1', 'LEG_2', 'LEG_3', 'SELF_LIFT', 'SETTLE'],
    `Emergence must follow strict 5-phase sequential order, saw ${stagesSeen.join('->')}`);
  assert.ok(maxResistance > 0.15, `Alien motors must receive real material resistance feedback from bonded lattice (${maxResistance})`);
  const lStats = lattice.stats();
  assert.ok(lStats.detached >= 4 && lStats.brokenBonds >= 6, `Contact breakthrough must snap bonds & detach slabs (${JSON.stringify(lStats)})`);
  // Regression: swallowing detached slabs inside a singularity must NEVER splice lat.tiles & break bond indices (ta.detached crash!)
  lSim.gravityWells.push({
    x: 0, y: 8, baseY: 0, z: 0, Rx: 95, Ry: 80, Rz: 95, targetRx: 95, pullG: 260, pullRadius: 400,
    spinSign: 1, strength: 1.0, terminalK: 0, collapsing: true, collapsePinch: 0.9, active: true,
  });
  for (let tick = 0; tick < 180; tick++) {
    lSim.time += 1 / 60;
    lattice.step(1 / 60);
    lattice.solveSubsurfaceContacts(1, { pressureOnly: false, head: { x: 0, y: 2, z: 0, r: 12, vy: 4 }, legs: [] }, 1 / 60);
  }
  lSim.gravityWells.length = 0;
  lattice.reset();
  assert.equal(lattice.stats().lattices, 0, 'lattice reset must cleanly remove all slabs & bonds');
  lattice.dispose();
});

test('v4 Transactional Terrain: exact multi-shape cut parity, zero-eviction overlap, and seamless 40 m tile borders', () => {
  // 1) JS craterEdgeJS matches GLSL craterEdgeAt formula across 360 azimuths for all 3 shape kinds
  for (const kind of [0, 1, 2]) {
    for (let deg = 0; deg < 360; deg += 5) {
      const a = (deg * Math.PI) / 180;
      const dx = Math.cos(a) * 0.85, dz = Math.sin(a) * 0.85;
      const phase = 1.73, yaw = 0.62;
      const e = craterEdgeJS(dx, dz, phase, kind, yaw);
      assert.ok(Number.isFinite(e) && e > 0);
      if (kind === 1) {
        // Inter-claw concavities produce larger edge values than claw tips (tri-lobe shape, not circle!)
        const tipA = yaw;
        const gapA = yaw + Math.PI / 3;
        const eTip = craterEdgeJS(Math.cos(tipA) * 0.8, Math.sin(tipA) * 0.8, 0, 1, yaw);
        const eGap = craterEdgeJS(Math.cos(gapA) * 0.8, Math.sin(gapA) * 0.8, 0, 1, yaw);
        assert.ok(eGap > eTip * 1.4, 'tri-lobe footprint edge must indent sharply between claws');
      }
    }
  }

  // 2) Multi-footprint eviction + emergence breach syncs uCraterShape and leaves bit-identical border heights
  const resources = createResourceRegistry();
  const terrainEngine = createTerrainEngine({ mode: 'flat' });
  const scene = new THREE.Scene();
  const ctx = {
    resources, scene, terrain: terrainEngine,
    U: {}, getGroundY: (x, z) => terrainEngine.getGroundY(x, z),
    inRing: () => false, waterSurfaces: [], fountainBasins: [],
  };
  const sim = { time: 1.0, ledger: { craters: [] }, debris: null };
  const terr = createTerrain(ctx, sim);
  const cu = craterUniforms(ctx);

  // Trigger emergence breach (kind=2) + 12 footprints (kind=1, exceeding MAX_FOOTPRINTS=10 to test atomic eviction)
  terr.emergenceBreach({ id: 'em1', x: 40, y: 0, z: 40, R: 32, depth: 10, seed: 11 });
  assert.equal(cu.uCraterShape.value[0], 2, 'emergence breach must publish kind=2 in uCraterShape');
  for (let i = 0; i < 12; i++) {
    sim.time += 0.5;
    terr.footprint({ unitId: 1, leg: i % 3, x: 40 + i * 11, y: 0, z: 40 + (i % 2) * 8, yaw: 0.4 * i, padR: 12, loadK: 0.85, material: 'asphalt', seed: 99 + i, time: sim.time });
  }
  const st = terr.stats();
  assert.equal(st.publishedCraters, st.craters, 'published GPU cuts must stay atomically synchronized with craters after eviction');
  assert.ok(cu.uCraterShape.value[4] === 1, 'footprint cut must publish kind=1 in uCraterShape');

  // Verify shared 40 m tile boundary vertex agreement (x = 40 boundary between tile i=0 and i=1)
  const hLeft = terr.heightAt(39.9999, 40);
  const hRight = terr.heightAt(40.0001, 40);
  assert.ok(Math.abs(hLeft - hRight) < 0.02, `40 m tile boundary must stay continuous (${hLeft} vs ${hRight})`);
  terr.dispose();
});

test('v4 Dynamic Singularity SDF, Frame-1 Inward Pull, 3-Node Coarse Deformation Cages, Bounded MPM & 10-Reset Cleanliness', async () => {
  const resources = createResourceRegistry();
  const terrainEngine = createTerrainEngine({ mode: 'flat' });
  const scene = new THREE.Scene();
  const ctx = {
    resources, scene, terrain: terrainEngine, CFG: { mobileLite: false },
    U: {}, getGroundY: (x, z) => terrainEngine.getGroundY(x, z),
    analyticalPicker: { setSupportedHeight() {}, buildingsInBox: () => [] },
    inRing: () => false, waterSurfaces: [], fountainBasins: [],
  };
  const sim = createSimulation(ctx);
  const mp = createMultiphysics(ctx, sim);
  const mpm = createGranularMPM(ctx, sim);
  const debris = await createDebris(ctx, sim, { lazyPhysics: false });
  const collapses = createCollapses(ctx, sim);
  sim.install('multiphysics', mp);
  sim.install('granular', mpm);
  sim.install('debris', debris);

  const scope = resources.createScope('v4-vortex-test');
  const vortex = createAlienVortex(ctx, sim, scope);
  assert.ok(ALIEN_PROFILES.colossus.domeRx >= 42 && ALIEN_PROFILES.colossus.domeRx <= 48, `Colossus singularity domeRx must be compact (~44 m, got ${ALIEN_PROFILES.colossus.domeRx})`);
  const rid = vortex.openRift(ALIEN_PROFILES.colossus, 0, 0, 0, 55123);
  const rift = vortex.rifts[0];
  assert.equal(rift.pulsesFired, 1, 'frame-0 gravitational stage must fire immediately on rift contact');
  assert.equal(rift.well.mode, 'gravity_inward');

  // 1) Frame-1 immediate inward velocity onset on loose debris (<= 3 ticks) & radial-dominant (non-orbiting) pull
  debris.spawn({ x: 85, y: 1.0, z: 0, sx: 1.5, sy: 0.8, sz: 1.2, vx: 0, vy: 0, vz: 0, color: 0x666666, material: 'concrete', seed: 7 });
  for (let t = 0; t < 3; t++) {
    sim.time += 1 / 60;
    vortex.step(1 / 60);
    debris.step(1 / 60);
  }
  const fSample = { x: 0, z: 0, p: 0, wind: 0, wx: 0, wz: 0, implode: false, source: null };
  sim.field(85, 0, fSample);
  assert.equal(fSample.implode, true);
  assert.ok(fSample.x < 0 && Math.abs(fSample.x) > Math.abs(fSample.z) * 4, 'gravitational field at x=+85 must pull strictly INWARD without orbiting');

  // 2) Dynamic SDF pulsation, triaxial anisotropy & lateral center drift synced to uVoidWave
  for (let t = 0; t < 180; t++) {
    sim.time += 1 / 60;
    vortex.step(1 / 60);
    mpm.step(1 / 60);
  }
  assert.ok(rift.metrics.maxAniso > 0.02, `singularity must exhibit dynamic triaxial anisotropy (${rift.metrics.maxAniso})`);
  assert.ok(rift.metrics.maxDrift > 0.5, `singularity must exhibit subtle terrain-locked lateral drift (${rift.metrics.maxDrift} m)`);
  const cu = craterUniforms(ctx);
  assert.equal(cu.uVoidDome.value[0], Math.fround(rift.x), 'uVoidDome X must match authoritative rift.x');
  assert.equal(cu.uVoidWave.value[0], Math.fround(rift.Rz), 'uVoidWave Rz must match authoritative rift.Rz');
  assert.ok(evalAnomalySDF(rift.x, rift.groundY + 5, rift.z, rift) < 0, 'interior point must evaluate < 0 in dynamic SDF');
  assert.ok(evalAnomalySDF(rift.x + rift.Rx * 2.5, rift.groundY + 5, rift.z, rift) > 0, 'exterior point must evaluate > 0 in dynamic SDF');

  // 3) 3-Node Coarse Deformation Cage bends -> fractures -> detaches -> lifts -> absorbs exactly once!
  const bld = makeBuilding('bld-cage-1', 42, 62, -10, 82, 10, 0, 36, 'steel');
  const rec = { id: bld.id, fid: bld.fid, entity: bld, state: 3, cutY: 0, pitch: 3.4, facing: 'steel', material: 'steel', seed: 901, pressure: 0.9, dx: -1, dz: 0, arch: {} };
  sim.ledger.entities.set(bld.id, rec);
  const body = collapses.release(rec, 36, { implode: true, x: rift.x, z: rift.z, seed: 55123 });
  assert.ok(body && body.cageMode, 'implosion building release must enter 3-node Coarse Deformation Cage mode');
  let sawBend = false, sawDetached = false;
  for (let t = 0; t < 360; t++) {
    sim.time += 1 / 60;
    collapses.step(1 / 60);
    if (Math.hypot(body.cageTopX, body.cageTopZ) > 0.5) sawBend = true;
    if (body.cageDetached) sawDetached = true;
    if (body.done) break;
  }
  assert.ok(sawBend, 'building cage crown must visibly bend toward the singularity before fracture');
  assert.ok(sawDetached, 'building cage must fracture and detach from its foundation');
  assert.equal(mp.stageOf(bld.id), ENTITY_STAGE.ABSORBED, 'absorbed building must reach final ABSORBED lifecycle stage');
  assert.equal(mp.stats().absorbedCount, 1, 'persistent ledger absorption must commit exactly once');
  assert.equal(mp.transition(bld.id, ENTITY_STAGE.ABSORBED), false, 'duplicate absorption commit must be rejected');

  // 4) Bounded MPM performance & 10x repeated-encounter reset cleanliness
  assert.ok(mpm.stats().lastStepMs < 5.0, `bounded MLS-MPM step (${mpm.stats().lastStepMs.toFixed(2)} ms) must remain fast`);
  for (let r = 0; r < 10; r++) {
    vortex.openRift(ALIEN_PROFILES.colossus, 10 * r, 0, -10 * r, 100 + r);
    mp.syncTerrainPatch(10 * r, -10 * r);
    mp.spawnEmergenceSlabs(10 * r, 0, -10 * r, 36, 100 + r);
    vortex.step(1 / 60);
    mp.step(1 / 60);
    mpm.step(1 / 60);
    vortex.reset();
    mp.reset();
    mpm.reset();
    debris.reset();
  }
  assert.equal(vortex.rifts.length, 0);
  assert.equal(mp.stats().heroSlabs, 0);
  assert.equal(mp.stats().heightfieldPatches, 0);
  assert.equal(mpm.stats().active, 0);

  // Verify coverage filter accepts all dynamic v4 meshes (0 unpatched)
  const dv = createDamageView({ ...ctx, scene }, sim);
  const cov = dv.coverage();
  assert.equal(cov.meshes?.unpatched ?? 0, 0, `all disaster v4 meshes must be excluded from unpatched world meshes (got ${cov.meshes?.unpatched})`);
  assert.equal(cov.tris?.unpatched ?? 0, 0, `all disaster v4 tris must be excluded from unpatched world tris (got ${cov.tris?.unpatched})`);

  scope.dispose();
  mp.dispose();
  mpm.dispose();
  debris.dispose();
  dv.dispose();
});

test('v4 Singularity Layer Isolation, Bounded Cage Strain, Phase-Dependent Collapse Vacuum & 3-Foot Simultaneous Smoke', async () => {
  // 1) Live tuning store + 7 isolated debug layer toggles + diff/apply/reset parity + new lensing/tidal defaults
  resetAlienTuning();
  assert.equal(ALIEN_TUNING_DEFAULTS.lensStrength, 1.26);
  assert.equal(ALIEN_TUNING_DEFAULTS.lensRadiusMul, 4.30);
  assert.equal(ALIEN_TUNING_DEFAULTS.tidalStrength, 1.25);
  assert.equal(ALIEN_TUNING_DEFAULTS.domeSoftness, 0.25);
  assert.equal(ALIEN_TUNING_DEFAULTS.blurStrength, 0.33);
  assert.equal(ALIEN_TUNING_DEFAULTS.blurSwirlMix, 0.15);
  assert.equal(ALIEN_TUNING_DEFAULTS.walkSpeedMul, 2.55);
  assert.equal(ALIEN_TUNING_DEFAULTS.footSmokeGain, 0.92);
  assert.equal(ALIEN_TUNING_DEFAULTS.footSmokeRadius, 0.92);
  assert.equal(ALIEN_TUNING_DEFAULTS.footSmokeLife, 0.95);
  assert.equal(ALIEN_TUNING_DEFAULTS.ringGlowMul, 1.05);
  assert.equal(ALIEN_PROFILES.colossus.frame, 640);
  assert.equal(ALIEN_PROFILES.titan.frame, 1180);
  assert.equal(ALIEN_PROFILES.incursion.frame, 1650);
  assert.equal(Object.keys(alienTuningDiff()).length, 0);
  isolateAlienDebugLayers({ dbgAttraction: 0, dbgMeshDeform: 0, dbgLensing: 1, dbgSuctionBlur: 0, dbgFluid: 0, dbgEmissive: 1, dbgClip: 1 });
  assert.equal(ALIEN_TUNING.dbgAttraction, 0);
  assert.equal(ALIEN_TUNING.dbgMeshDeform, 0);
  assert.equal(ALIEN_TUNING.dbgLensing, 1);
  assert.equal(ALIEN_TUNING.dbgSuctionBlur, 0);
  assert.equal(setAlienTuning('global', 'lensStrength', 1.50), true);
  assert.equal(setAlienTuning('colossus', 'domeRx', 72), true);
  assert.equal(ALIEN_PROFILES.colossus.horizonR, 72);
  const diff = alienTuningDiff();
  assert.equal(diff.global.lensStrength, 1.50);
  assert.equal(diff.colossus.domeRx, 72);
  resetAlienTuning();
  assert.equal(ALIEN_TUNING.lensStrength, ALIEN_TUNING_DEFAULTS.lensStrength);
  assert.equal(ALIEN_PROFILES.colossus.domeRx, 44);
  const reApplied = applyAlienTuning(diff);
  assert.ok(reApplied.applied >= 5 && reApplied.refused.length === 0);
  resetAlienTuning();

  // 2) Fast spiraling suction kinematics: default activeSwirl=0.82 spirals inward with centrifugal cap (never orbits forever);
  //    activeSwirl=0 pulls dead-straight & damps sideways orbit; collapse snaps radial vacuum & absorbs immediately at horizon.
  assert.equal(ALIEN_TUNING.pullGMul, 6.0);
  assert.equal(ALIEN_TUNING.activeSwirl, 0.82);
  const wellActive = { x: 0, baseY: 0, z: 0, Rx: 58, Ry: 44, targetRx: 58, pullG: 185, pullRadius: 480, spinSign: 1, strength: 1.0, terminalK: 0, collapsing: false, collapsePinch: 0, active: true };
  const kSwirlDef = evalGravityKinematics(110, 12, 0, 0, 0, 0, wellActive, 1.0, 1 / 60);
  assert.ok(kSwirlDef.ax < -80 && Math.abs(kSwirlDef.az) > 40, `default pullGMul=6 / activeSwirl=0.82 must pull fast & spiral inward (ax=${kSwirlDef.ax}, az=${kSwirlDef.az})`);
  // Centrifugal-safe cap: verify an object starting at rest with activeSwirl=0.82 actually spirals INTO the event horizon (never stalls in orbit!)
  {
    let px = 120, py = 10, pz = 0, vx = 0, vy = 0, vz = 0, swallowed = false;
    const kin = {};
    for (let st = 0; st < 180; st++) {
      evalGravityKinematics(px, py, pz, vx, vy, vz, wellActive, 1.0, 1 / 60, kin);
      vx += kin.ax / 60; vy += kin.ay / 60; vz += kin.az / 60;
      const sp = Math.hypot(vx, vy, vz);
      if (sp > kin.maxSpeed) { vx *= kin.maxSpeed / sp; vy *= kin.maxSpeed / sp; vz *= kin.maxSpeed / sp; }
      px += vx / 60; py += vy / 60; pz += vz / 60;
      if (kin.collapseSwallow) { swallowed = true; break; }
    }
    assert.equal(swallowed, true, `activeSwirl=0.82 must spiral cleanly into event horizon without orbital stalling (end r=${Math.hypot(px, pz).toFixed(1)})`);
  }
  setAlienTuning('global', 'activeSwirl', 0);
  const kAct = evalGravityKinematics(110, 12, 0, 0, 0, 0, wellActive, 1.0, 1 / 60);
  assert.ok(kAct.ax < -40, `active singularity must pull strongly straight inward (got ax=${kAct.ax})`);
  assert.ok(Math.abs(kAct.az) < 1e-3, `activeSwirl=0 must NOT add sideways orbital acceleration (got az=${kAct.az})`);
  const kDamp = evalGravityKinematics(110, 12, 0, 0, 0, 25, wellActive, 1.0, 1 / 60);
  assert.ok(kDamp.az < -80, `activeSwirl=0 must damp pre-existing sideways velocity to prevent orbiting (got az=${kDamp.az})`);
  const kHorizon = evalGravityKinematics(50, 10, 0, -40, 0, 0, wellActive, 1.0, 1 / 60);
  assert.equal(kHorizon.collapseSwallow, true, 'objects reaching inside event horizon must be absorbed immediately without piling up');
  setAlienTuning('global', 'activeSwirl', 0.45);
  const kOptSwirl = evalGravityKinematics(110, 12, 0, 0, 0, 0, wellActive, 1.0, 1 / 60);
  assert.ok(Math.abs(kOptSwirl.az) > 20, 'explicit /dev activeSwirl override must still add tangential swirl when desired');
  resetAlienTuning();

  const wellCollapsing = { ...wellActive, Rx: 14, Ry: 12, strength: 0.45, collapsing: true, collapsePinch: 0.85 };
  const kCol = evalGravityKinematics(110, 12, 0, 0, 5, 35, wellCollapsing, 1.0, 1 / 60);
  assert.ok(kCol.ax < kAct.ax * 1.8, `collapse vacuum must spike inward radial acceleration dramatically (${kCol.ax} vs ${kAct.ax})`);
  assert.ok(kCol.az < -150, `collapse vacuum must violently damp existing tangential velocity (+35 -> az=${kCol.az})`);
  const kClose = evalGravityKinematics(22, 4, 0, -50, 0, 0, { ...wellCollapsing, strength: 0.18 }, 1.0, 1 / 60);
  assert.equal(kClose.collapseSwallow, false, 'stragglers outside the shrinking aperture must NOT be force-deleted; survivors fall as debris');
  const wellTight = { ...wellCollapsing, Rx: 12, Ry: 10, Rz: 12, strength: 0.45, active: true };
  assert.equal(sweptHitAnomaly(evalAnomalySDF, -40, 5, 0, 40, 5, 0, wellTight, 0.02), true, 'sweptHitAnomaly must catch fast projectile jumping across a 12 m rift');
  assert.equal(sweptHitAnomaly(evalAnomalySDF, 80, 5, 0, 60, 5, 0, wellTight, 0.02), false, 'sweptHitAnomaly must NOT catch a segment passing outside the rift');

  // 3) 3-Foot Simultaneous Stride Smoke: all 3 feet fit inside ONE pelvis-centered domain without wiping earlier feet!
  for (const kind of ['colossus', 'titan']) {
    const spec = ALIEN_PROFILES[kind];
    const stanceR = spec.tripodHeight * 0.305;
    const pool = createStridePool();
    const legAngles = [Math.PI / 3, -Math.PI / 3, Math.PI];
    const plan0 = strideVolumePlan({
      x: Math.cos(legAngles[0]) * stanceR,
      z: Math.sin(legAngles[0]) * stanceR,
      bodyX: 0, bodyZ: 0, padR: spec.footPadR, H: spec.tripodHeight, material: 'asphalt', seed: 7,
    });
    assert.equal(plan0.cx, 0, `${kind} stride domain must center on pelvis bodyX when footSmokeAll3=1`);
    assert.equal(plan0.cz, 0, `${kind} stride domain must center on pelvis bodyZ when footSmokeAll3=1`);
    for (let li = 0; li < 3; li++) {
      const fx = Math.cos(legAngles[li]) * stanceR;
      const fz = Math.sin(legAngles[li]) * stanceR;
      const d = Math.hypot(fx - plan0.cx, fz - plan0.cz);
      assert.ok(d <= plan0.L * 0.44, `${kind} foot ${li} dist ${d.toFixed(1)} m must fit inside 0.44*L (${(plan0.L * 0.44).toFixed(1)} m) without triggering wipe!`);
      strideIngest(pool, { x: fx, z: fz, bodyX: 0, bodyZ: 0, padR: spec.footPadR, H: spec.tripodHeight, loadK: 0.9, vy: -12, material: 'asphalt', yaw: legAngles[li] }, li * 0.8, 0, plan0.L * 0.46 - d, plan0.L / 96, li * 0.8);
    }
    const liveWallJets = pool.filter(s => s.live && s.kind === 1);
    assert.equal(liveWallJets.length, 3, `${kind} must keep ALL 3 foot smokes live simultaneously in the stride pool (got ${liveWallJets.length})`);
  }

  // 4) Bounded building cage strain check: crown bend stays <= 12 m (never 150 m jagged polygon shards!)
  const resources = createResourceRegistry();
  const terrainEngine = createTerrainEngine({ mode: 'flat' });
  const scene = new THREE.Scene();
  const ctx = {
    resources, scene, terrain: terrainEngine, CFG: { mobileLite: false },
    U: {}, getGroundY: () => 0, analyticalPicker: { setSupportedHeight() {}, buildingsInBox: () => [] },
    inRing: () => false, waterSurfaces: [], fountainBasins: [],
  };
  const sim = createSimulation(ctx);
  const collapses = createCollapses(ctx, sim);
  const bld = makeBuilding('bld-bound-1', 77, 90, -10, 110, 10, 0, 80, 'steel');
  const rec = { id: bld.id, fid: bld.fid, entity: bld, state: 3, cutY: 0, pitch: 3.4, facing: 'steel', material: 'steel', seed: 111, pressure: 0.9, dx: -1, dz: 0, arch: {} };
  sim.ledger.entities.set(bld.id, rec);
  sim.gravityWells.push(wellActive);
  const body = collapses.release(rec, 80, { implode: true, x: 0, z: 0, seed: 111 });
  let maxCageBend = 0;
  for (let t = 0; t < 240; t++) {
    sim.time += 1 / 60;
    collapses.step(1 / 60);
    maxCageBend = Math.max(maxCageBend, Math.hypot(body.cageTopX || 0, body.cageTopZ || 0));
    if (body.done) break;
  }
  assert.ok(maxCageBend > 0.5 && maxCageBend <= 12.01, `bounded building deformation cage must stay recognizable (<= 12 m, got ${maxCageBend.toFixed(2)} m)`);
  assert.ok(body.tidalBlend > 0.5, `detached imploding building must ramp smooth tidalBlend for spaghettification (got ${body.tidalBlend})`);

  // 5) Low 2-story ruko released by implosion gets >= 4 vertical bands so tidal curve & taper stay smooth (default remains 1+)
  const rukoRing = [[[0, 0], [8, 0], [8, 8], [0, 8]]];
  assert.equal(bodyGeometry(rukoRing, 0, 6, 3.5).count, 2);
  assert.equal(bodyGeometry(rukoRing, 0, 6, 3.5, 0.3, [0xffffff, 0xffffff, 0xffffff], 4).count, 4);

  // 6) Verify zero-inversion monotonicity & volume-preserving differential stretch of voidTidalDeform kernel
  const evalTidalS = (s, rO, k, dC, rEff) => {
    const u = Math.max(-2.5, Math.min(2.5, s / rO));
    const z = 1.8 * u;
    const ez = Math.exp(-Math.abs(z));
    const sp = Math.max(z, 0) + Math.log(1 + ez);
    const sig = z >= 0 ? 1 / (1 + ez) : ez / (1 + ez);
    const dS = rO * k * (0.45 * u + 1.25 * (sp - 0.6931472));
    const dPosCap = Math.min(Math.max(dC - rO * 0.5 + rEff * 0.18, rO * 0.8), Math.min(rO * 3.4, 48.0));
    const dNegCap = Math.min(rO * 1.4, 24.0);
    const dSClamped = dS >= 0 ? dPosCap * (1 - Math.exp(-dS / dPosCap)) : -dNegCap * (1 - Math.exp(dS / dNegCap));
    const lamLocal = 1 + k * (0.45 + 2.25 * sig);
    const lamPerp = Math.max(0.24, Math.min(1.0, Math.pow(lamLocal, -0.52)));
    return { sNew: s + dSClamped, lamPerp };
  };
  let prevS = -Infinity;
  for (let i = -24; i <= 24; i++) {
    const cur = evalTidalS(i * 0.5, 12, 1.85, 90, 58);
    assert.ok(cur.sNew > prevS, `voidTidalDeform must remain strictly monotone (no inverted triangles) at s=${i * 0.5}`);
    prevS = cur.sNew;
  }
  const farTip = evalTidalS(-12, 12, 1.25, 90, 58);
  const nearTip = evalTidalS(12, 12, 1.25, 90, 58);
  assert.ok(Math.abs(nearTip.sNew) > Math.abs(farTip.sNew) * 1.25, 'near end must stretch further toward singularity than far end');
  assert.ok(nearTip.lamPerp < farTip.lamPerp * 0.82, 'near end must narrow tighter than far end (volume-preserving spaghettification)');
  resources.dispose?.();
});


test('v6 Grounded ankle lock, variable pace regimes, dry cracks vs water splash, and 5-phase rapid collapse rebound', () => {
  resetAlienTuning();
  assert.equal(ALIEN_PROFILES.colossus.collapseDur, 0.24);
  assert.equal(ALIEN_PROFILES.titan.collapseDur, 0.28);
  assert.equal(ALIEN_PROFILES.incursion.collapseDur, 0.28);

  // 1) Grounded ankle lock & variable pace regimes (STALK / STRIDE / SURGE) on sloped terrain
  const spec = ALIEN_PROFILES.colossus;
  const groundAt = (x, z) => 4.0 * Math.sin(x * 0.005) - 2.5 * Math.cos(z * 0.006);
  const rig = createTripodEntity(spec, { x: 0, y: groundAt(0, 0), z: 0 }, 314159, 0, {
    groundAt,
    queryBuildings: () => [],
    inside: () => true,
    isRiftVoid: () => false,
  });
  const ankleOffY = FOOT_ANKLE_HEIGHT_U * rig.state.scaleK;
  let maxAnkleErr = 0, maxReachRatio = 0, maxRoll = 0, maxStepJumpY = 0, maxYawTickJump = 0;
  const totalLegLen = rig.state.legLens[0] + rig.state.legLens[1] + rig.state.legLens[2];
  const pacesSeen = new Set();
  const wrapAng = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
  for (let tick = 0; tick < 7200; tick++) {
    const prevYs = rig.state.legs.map(l => l.y);
    const prevYaw = rig.state.yaw;
    rig.step(1 / 60);
    if (rig.state.phase === 'ROAMING' || rig.state.phase === 'OBSERVING') {
      maxYawTickJump = Math.max(maxYawTickJump, Math.abs(wrapAng(rig.state.yaw - prevYaw)));
    }
    if (rig.state.phase === 'ROAMING') {
      pacesSeen.add(rig.state.paceMode);
      maxRoll = Math.max(maxRoll, Math.abs(rig.state.roll));
    }
    if (rig.state.phase === 'ROAMING' || rig.state.phase === 'OBSERVING' || rig.state.phase === 'AWAKENING') {
      for (let li = 0; li < 3; li++) {
        const L = rig.state.legs[li];
        if (!L.anchored) maxStepJumpY = Math.max(maxStepJumpY, Math.abs(L.y - prevYs[li]));
        maxAnkleErr = Math.max(maxAnkleErr, Math.abs(L.bezier.p3.y - (L.y + ankleOffY)));
        // Sleek turnaround cubic-Bezier control points must stay strictly inside the leg's vertical swing plane (zero frx/frz skew!)
        const rx = L.planeDir.x, rz = L.planeDir.z;
        const p1Out = Math.abs((L.bezier.p1.x - L.joints.j0.x) * (-rz) + (L.bezier.p1.z - L.joints.j0.z) * rx);
        const p2Out = Math.abs((L.bezier.p2.x - L.joints.j0.x) * (-rz) + (L.bezier.p2.z - L.joints.j0.z) * rx);
        assert.ok(p1Out < 1e-4 && p2Out < 1e-4, `leg ${li} Bezier curve must lie strictly in vertical swing plane (err=${p1Out.toFixed(5)}, ${p2Out.toFixed(5)})`);
        if (!L.anchored) continue;
        const hip = L.joints.j0;
        const reach = Math.hypot(L.bezier.p3.x - hip.x, L.bezier.p3.y - hip.y, L.bezier.p3.z - hip.z);
        maxReachRatio = Math.max(maxReachRatio, reach / totalLegLen);
      }
    }
  }
  assert.ok(maxAnkleErr < 1e-4, `bz.p3.y must lock flush to L.y + ankleOffY (drift=${maxAnkleErr})`);
  assert.ok(maxReachRatio <= 0.94, `pelvis reach clamp must prevent kayang overextension (ratio=${maxReachRatio.toFixed(3)})`);
  assert.ok(maxRoll <= 0.13, `critically-damped chassis roll must stay commanding & steady (got ${maxRoll.toFixed(3)} rad)`);
  assert.ok(maxStepJumpY < 3.5, `swing-to-approach vertical trajectory must be C0 continuous (max tick jump=${maxStepJumpY.toFixed(2)} m)`);
  assert.ok(pacesSeen.size >= 2, `tripod must vary procedural pace across STALK/STRIDE/SURGE (saw ${[...pacesSeen].join(',')})`);
  assert.ok(LEG_JOINT_LIMITS.azMax <= 0.40, 'hip abduction stop must stay tight (<= 0.40 rad) to prevent leg twisting');
  assert.ok(rig.state.metrics.maxPelvisTwist <= 0.28, `pelvis must stay ground-locked to planted stance (max twist=${rig.state.metrics.maxPelvisTwist.toFixed(3)} rad)`);
  assert.ok(rig.state.metrics.minFootAzSep >= 0.92, `3 legs must never cross or braid during turns (min sep=${rig.state.metrics.minFootAzSep.toFixed(3)} rad)`);
  assert.ok(maxYawTickJump <= 0.025, `pelvis yaw must never snap in a single tick (max jump=${maxYawTickJump.toFixed(4)} rad)`);

  // 1b) Sharp 170-deg reversal anti-spin check: pelvis stays locked to planted stance (rotates ONLY via stepping & 120-deg symmetry),
  //     while the independent rotary head turret turns smoothly to track the target behind!
  const revRig = createTripodEntity(spec, { x: 0, y: 0, z: 0 }, 90909, 0, {
    groundAt: () => 0, queryBuildings: () => [], inside: () => true, isRiftVoid: () => false,
  });
  for (let t = 0; t < 1800 && revRig.state.phase !== 'ROAMING'; t++) revRig.step(1 / 60);
  assert.equal(revRig.state.phase, 'ROAMING');
  const startYaw = revRig.state.yaw;
  const behindAng = startYaw + Math.PI * 0.94;
  revRig.state.huntTarget.x = revRig.state.pelvis.x + Math.sin(behindAng) * 520;
  revRig.state.huntTarget.z = revRig.state.pelvis.z + Math.cos(behindAng) * 520;
  revRig.state.roamBudget = 30;
  revRig.state.phaseTime = 0;
  let plantedYawDrift = 0;
  let prevYaw3 = revRig.state.yaw;
  let maxHeadTurn = 0;
  const wrapA = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
  for (let t = 0; t < 420; t++) {
    revRig.step(1 / 60);
    const allPlanted = revRig.state.legs.every(l => l.anchored);
    if (allPlanted) plantedYawDrift += Math.abs(wrapA(revRig.state.yaw - prevYaw3));
    prevYaw3 = revRig.state.yaw;
    maxHeadTurn = Math.max(maxHeadTurn, Math.abs(wrapA(revRig.state.headYaw - startYaw)));
  }
  assert.ok(revRig.state.metrics.maxPelvisTwist <= 0.28, `170-deg reversal must not twist pelvis past planted feet (got ${revRig.state.metrics.maxPelvisTwist.toFixed(3)})`);
  assert.ok(Math.abs(wrapA(revRig.state.yaw - startYaw)) <= Math.PI / 2, `120-deg symmetric chassis must never pirouette 180 deg in place (delta=${wrapA(revRig.state.yaw - startYaw).toFixed(3)})`);
  assert.ok(maxHeadTurn > 1.2, `independent rotary head turret must turn to track target behind (turned ${maxHeadTurn.toFixed(2)} rad)`);
  assert.ok(plantedYawDrift < 1.2, `chassis must turn via discrete stepping rather than skating/spinning on 3 planted feet (plantedDrift=${plantedYawDrift.toFixed(2)})`);

  // 2) FootContact: dry asphalt emits radial footstep fracture cracks; water emits splash & skips cracks
  const fractures = [];
  const splashes = [];
  const mockCtx = {
    fountainBasins: [{ x0: 90, x1: 130, z0: -20, z1: 20 }],
    roadIntel: { isOnGroundCarriageway: () => true },
  };
  const mockSim = {
    time: 10,
    query: () => [],
    ledger: { entities: new Map() },
    terrain: {
      waterAt: (x, z) => x < -80 && z > -20 && z < 20,
      waterY: () => -0.6,
      footprint() {},
      fracture: opts => fractures.push(opts),
    },
    effects: {
      footWaterSplash: (c, s) => splashes.push({ x: c.x, z: c.z, s }),
      footContactFluid() {},
    },
    optics: { addTremor() {} },
    debris: { spawn() {} },
  };
  assert.equal(surfaceMaterial(mockCtx, mockSim, 0, 0, null), 'asphalt');
  assert.equal(surfaceMaterial(mockCtx, mockSim, 110, 0, null), 'water');
  assert.equal(surfaceMaterial(mockCtx, mockSim, -100, 0, null), 'water');

  const dryContact = { unitId: 1, leg: 0, x: 0, y: 0, z: 0, yaw: 0.3, padR: 16, loadK: 1, vy: -14, material: 'asphalt', seed: 12, time: 10, kind: 'colossus' };
  dispatchFootContact(mockCtx, mockSim, dryContact);
  assert.equal(fractures.length, 1, 'dry asphalt footstep must emit radial fracture crack');
  assert.equal(fractures[0].footstep, true);
  assert.ok(!dryContact.splashed && splashes.length === 0);

  const wetContact = { unitId: 1, leg: 1, x: 110, y: -0.6, z: 0, yaw: 1.1, padR: 16, loadK: 1, vy: -14, material: 'water', seed: 13, time: 10.5, kind: 'colossus' };
  dispatchFootContact(mockCtx, mockSim, wetContact);
  assert.equal(wetContact.splashed, true, 'water footstep must trigger splash');
  assert.equal(splashes.length, 1);
  assert.equal(fractures.length, 1, 'water footstep must NOT carve asphalt fracture cracks');

  // 3) Strict 5-phase sequential closure: ACTIVE_ACCRETION -> TERMINAL_INFALL -> RAPID_PINCH_OFF -> IMMEDIATE_VOLUMETRIC_REBOUND -> TURBULENT_AFTERMATH
  const vRes = createResourceRegistry();
  const vTerr = createTerrainEngine({ mode: 'flat' });
  const reboundEvents = [];
  let stopCalls = 0, resetCalls = 0;
  const vCtx = {
    resources: vRes, scene: new THREE.Scene(), terrain: vTerr, CFG: { mobileLite: false },
    U: {}, getGroundY: () => 0, analyticalPicker: { setSupportedHeight() {}, buildingsInBox: () => [] },
    inRing: () => false, waterSurfaces: [], fountainBasins: [],
  };
  const vSim = createSimulation(vCtx);
  vSim.effects = {
    startAlienFluid() {},
    syncAlienFluid() {},
    reboundAlienFluid: ev => reboundEvents.push(ev),
    stopAlienFluid: () => { stopCalls++; },
    reset: () => { resetCalls++; },
  };
  const vortex = createAlienVortex(vCtx, vSim, vRes.createScope('v6-vortex'));
  const rid = vortex.openRift(ALIEN_PROFILES.colossus, 0, 0, 0, 555, null);
  for (let i = 0; i < 120; i++) { vSim.time += 1 / 60; vortex.step(1 / 60); }
  const rMid = vortex.rifts[0];
  assert.ok(rMid && rMid.phase === 'ACTIVE_ACCRETION' && rMid.distortionEnv === 1.0,
    `active singularity must stay in ACTIVE_ACCRETION with full distortionEnv=1.0 (got ${rMid?.phase})`);
  const kAcc = evalGravityKinematics(110, 12, 0, 0, 0, 0, rMid.well, 1.0, 1 / 60);
  const srcScratch = Array.from({ length: 8 }, () => ({}));
  assert.ok(alienSourcesAt({ seed: 1 }, 2.0, srcScratch, rMid) > 0, 'active accretion emits perimeter entrainment streams');
  const tTrigger = vSim.time;
  const phasesSeen = [rMid.phase];
  let termPeakAx = 0, pinchStartT = null, pinchStartRx = null, pinchMidRx = null, pinchMidStr = null;
  vortex.triggerCollapse(rid);
  while (vortex.rifts.length > 0 && vSim.time - tTrigger < 2.5) {
    vSim.time += 1 / 60;
    vortex.step(1 / 60);
    const cur = vortex.rifts[0];
    if (cur) {
      if (phasesSeen[phasesSeen.length - 1] !== cur.phase) phasesSeen.push(cur.phase);
      // Rebound MUST remain strictly OFF while TERMINAL_INFALL or RAPID_PINCH_OFF is still running!
      assert.equal(vortex.rebounds.length, 0, `rebound must NEVER fire during ${cur.phase}`);
      assert.equal(reboundEvents.length, 0, `reboundAlienFluid must NEVER overlap ${cur.phase}`);
      if (cur.phase === 'TERMINAL_INFALL') {
        assert.equal(alienSourcesAt({ seed: 1 }, 3.0, srcScratch, cur), 0, 'new fluid emitters must stop during TERMINAL_INFALL');
        if (cur.terminalK > 0.7) {
          const kTerm = evalGravityKinematics(110, 12, 0, 0, 0, 0, cur.well, 1.0, 1 / 60);
          termPeakAx = Math.min(termPeakAx, kTerm.ax);
          const cu = craterUniforms(vCtx);
          assert.equal(cu.uVoidCfg.value[3], ALIEN_TUNING_DEFAULTS.tidalStrength);
          assert.ok(Math.abs(Math.abs(cu.uVoidParam.value[2]) - ALIEN_TUNING_DEFAULTS.activeSwirl) < 1e-4, 'signedSwirl must mirror ALIEN_TUNING.activeSwirl');
          assert.ok(Math.abs(cu.uVoidPhase.value[3] - cur.terminalK) < 1e-4, 'uVoidPhase[3] must mirror r.terminalK');
        }
      }
      if (cur.phase === 'RAPID_PINCH_OFF') {
        if (pinchStartT === null) { pinchStartT = vSim.time; pinchStartRx = cur.collapseStartRx; }
        const cuApprox = (vSim.time - cur.collapseStart) / ALIEN_PROFILES.colossus.collapseDur;
        if (pinchMidRx === null && cuApprox >= 0.48) { pinchMidRx = cur.Rx; pinchMidStr = cur.strength; }
      }
    }
  }
  const pinchElapsed = vSim.time - (pinchStartT ?? tTrigger);
  assert.deepEqual(phasesSeen, ['ACTIVE_ACCRETION', 'TERMINAL_INFALL', 'RAPID_PINCH_OFF'],
    `closure must execute strictly sequential phases (saw ${phasesSeen.join('->')})`);
  assert.ok(termPeakAx < kAcc.ax * 1.9, `TERMINAL_INFALL must sharply boost inward pull (${termPeakAx.toFixed(1)} vs ${kAcc.ax.toFixed(1)})`);
  assert.equal(vortex.rifts.length, 0, 'rift must finish closing promptly');
  assert.ok(pinchElapsed >= 0.18 && pinchElapsed <= 0.34, `RAPID_PINCH_OFF must snap shut over ~0.24 s (took ${pinchElapsed.toFixed(3)} s)`);
  const midRatio = pinchMidRx / Math.max(1, pinchStartRx);
  assert.ok(midRatio >= 0.52 && midRatio <= 0.80, `at mid pinch-off (50%), accelerating implosion must be clearly shrinking (got ${(midRatio * 100).toFixed(1)}%)`);
  assert.equal(pinchMidStr, 1.0, 'shrinking dome must stay 100% solid pitch-black through mid pinch-off instead of fading out early');
  assert.equal(vortex.rebounds.length, 1, 'pinch-off completion must publish exactly one authoritative IMMEDIATE_VOLUMETRIC_REBOUND event');
  assert.equal(vortex.rebounds[0].phase, 'IMMEDIATE_VOLUMETRIC_REBOUND');
  assert.equal(reboundEvents.length, 1, 'pinch-off completion must invoke reboundAlienFluid on existing 3D fluid slot');
  assert.equal(stopCalls, 0, 'reboundAlienFluid must handle closure without abrupt stopAlienFluid');
  assert.equal(resetCalls, 0, 'pinch-off must NEVER reset the 3D fluid simulation');
  // Advance past rebound impulse duration into Phase 05: TURBULENT_AFTERMATH (persists without popping!)
  for (let i = 0; i < 60; i++) { vSim.time += 1 / 60; vortex.step(1 / 60); }
  assert.equal(vortex.rebounds.length, 1);
  assert.equal(vortex.rebounds[0].phase, 'TURBULENT_AFTERMATH');
  vRes.dispose?.();
});

test('v7 Real Rapier 0.21 articulated tripod rig builds 12 motorized revolute joints, toggles ground anchors, steps NaN-free, and frees cleanly', async () => {
  const R = await import('@dimforge/rapier3d-compat');
  await R.init();
  const world = new R.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = 1 / 60;
  const resources = createResourceRegistry();
  const ctx = { resources, CFG: { mobileLite: false }, getGroundY: () => 0 };
  const sim = {
    time: 0,
    debris: { getPhysicsWorld: () => ({ R, world }) },
    terrain: { heightAt: () => 0 },
  };
  const mp = createMultiphysics(ctx, sim);
  const rig = createTripodEntity(ALIEN_PROFILES.colossus, { x: 0, y: 0, z: 0 }, 5151, 0, {
    groundAt: () => 0, queryBuildings: () => [], inside: () => true, isRiftVoid: () => false,
  });
  for (let t = 0; t < 1800 && rig.state.phase !== 'ROAMING'; t++) rig.step(1 / 60);
  assert.equal(rig.state.phase, 'ROAMING');

  const countBodies = () => { let n = 0; world.forEachRigidBody(() => n++); return n; };
  assert.equal(countBodies(), 0);
  mp.syncTripodColliders(7, rig.state);
  assert.equal(countBodies(), 16, 'articulated tripod must create 1 pelvis + 12 leg links + 3 foot pads');
  assert.equal(mp.stats().legProxyUnits, 1);

  let jointCount = 0, limitedCount = 0;
  world.impulseJoints.forEach(j => { jointCount++; if (j.limitsEnabled?.()) limitedCount++; });
  assert.equal(limitedCount, 12, 'all 12 revolute hip/knee/hock joints must enable mechanical angle limits');
  assert.ok(jointCount >= 14 && jointCount <= 15, `expected 12 revolute + 2..3 spherical foot anchors (got ${jointCount})`);

  for (let t = 0; t < 120; t++) {
    rig.step(1 / 60);
    mp.syncTripodColliders(7, rig.state);
    world.step();
  }
  world.forEachRigidBody(b => {
    const tr = b.translation();
    assert.ok(Number.isFinite(tr.x + tr.y + tr.z), `Rapier body must stay finite (got ${tr.x},${tr.y},${tr.z})`);
  });
  assert.ok(Number.isFinite(rig.state.rapierResistance) && rig.state.rapierResistance >= 0 && rig.state.rapierResistance <= 1);

  mp.removeTripodColliders(7);
  const remJoints = world.impulseJoints.len();
  assert.equal(countBodies(), 0, 'removeTripodColliders must remove all 16 rigid bodies');
  assert.equal(remJoints, 0, 'removeTripodColliders must remove all revolute and spherical anchor joints');
  assert.equal(mp.stats().legProxyUnits, 0);
  mp.dispose();
  world.free();
});

test('v7 Dedicated Rift Extraction (Monas & supertalls), Progressive FFD Absorption, Survivor Retention & Subdivision', () => {
  resetAlienTuning();
  const simMock = {
    time: 10,
    pressure: () => 0.12,
    query: () => [],
    ledger: { entities: new Map() },
  };
  const riftEvt = {
    id: 'rift:monas', seed: 4242, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
    implode: true, emergenceOnly: false, crater: 0, domeRx: 58, reach: 500, strength: 1.0,
  };

  // 1) Monas (132 m monument) shears off above its embedded root plinth while supertall (180 m glass tower) extracts from y0
  const monas = makeBuilding('monas-1', 101, 120, -22, 165, 22, 0, 132, 'concrete');
  monas.rec = { id: 'monas-1', n: 'Monumen Nasional', mon: true, bespoke: true, m: 'concrete', lv: 18 };
  const monHit = { entity: monas, distance: 120, direct: false, x: 120, z: 0, dx: 1, dz: 0, tx: 0, tz: 1 };
  const monRes = solve(simMock, riftEvt, monHit, null, 1);
  assert.ok(monRes, 'Monas must be extracted by dedicated rift solver');
  assert.equal(monRes.arch.kind, 'monument');
  assert.equal(monRes.state, 3, 'Monas must preserve its embedded root plinth (state=3) instead of ripping out as one set from y=0');
  assert.ok(Math.abs(monRes.cutY - 0.13 * 132) < 1e-6, `Monas cutY must anchor at arch.root (${monRes.cutY})`);
  assert.equal(monRes.arch.persist, false);
  assert.equal(monRes.arch.snap, null);
  assert.equal(monRes.arch.root, 0.13);
  assert.equal(monRes.arch.section, 0.3);
  assert.equal(monRes.arch.mode, 'implode');
  assert.ok(monRes.dx < -0.9, 'Monas pull direction must point straight inward toward the rift');

  const tower = makeBuilding('supertall-1', 102, 200, -18, 236, 18, 0, 180, 'glass');
  tower.rec = { id: 'supertall-1', typ: 'office', bespoke: true, m: 'glass', lv: 48 };
  const towRes = solve(simMock, riftEvt, { entity: tower, distance: 200, direct: false, x: 200, z: 0, dx: 1, dz: 0, tx: 0, tz: 1 }, null, 1);
  assert.ok(towRes && towRes.state === 4 && towRes.cutY === 0 && towRes.arch.persist === false && towRes.arch.snap === null);

  // Plaza deck remains ground-level cracked (not extracted into sky)
  const plaza = makeBuilding('plaza-1', 103, 80, -30, 140, 30, 0, 0.5, 'concrete');
  plaza.rec = { id: 'plaza-1', plaza: true, m: 'concrete' };
  const plzRes = solve(simMock, riftEvt, { entity: plaza, distance: 80, direct: false, x: 80, z: 0, dx: 1, dz: 0, tx: 0, tz: 1 }, null, 1);
  assert.ok(plzRes && plzRes.arch.ground && plzRes.state <= 2 && plzRes.cutY === plaza.y1);

  // 2) Progressive FFD absorption: leading end absorbs first; mesh stays alive until all 4 cross;
  //    zero underground dive and zero far-side slingshot even for a 180 m supertall!
  const well = {
    x: 0, baseY: 0, groundY: 0, z: 0, Rx: 58, Ry: 44, Rz: 58, targetRx: 58,
    pullG: 185, pullRadius: 520, spinSign: 1, strength: 1.0, terminalK: 0, collapsing: false, collapsePinch: 0, active: true,
  };
  for (const [label, specB, expectFrontFirst] of [
    ['horiz60@110', { cx: 110, cz: 0, cut: 0, base: 0, L: 16, w: 60, t: 0, cageDetached: true, cageFractureAt: 0.1 }, true],
    ['vert36@140', { cx: 140, cz: 0, cut: 0, base: 0, L: 36, w: 18, t: 0, cageDetached: true, cageFractureAt: 0.1 }, true],
    ['vert180@160', { cx: 160, cz: 0, cut: 0, base: 0, L: 180, w: 30, t: 0, cageDetached: true, cageFractureAt: 0.1 }, false],
  ]) {
    const ffd = createFfdLattice(specB, well, { ductility: 0.5 });
    let sawPartial = false, finished = false, minY = Infinity, minX = Infinity, maxR = 0;
    const startR = Math.hypot(specB.cx, specB.cz) + specB.w * 0.6;
    for (let i = 0; i < 480; i++) {
      finished = stepFfdLattice(ffd, specB, well, evalAnomalySDF, 1 / 60, () => 0);
      const cnt = ffd.pts.reduce((n, p) => n + (p.absorbed ? 1 : 0), 0);
      for (const p of ffd.pts) if (!p.absorbed) {
        minY = Math.min(minY, p.y);
        minX = Math.min(minX, p.x);
        maxR = Math.max(maxR, Math.hypot(p.x - well.x, p.z - well.z));
      }
      if (cnt > 0 && cnt < 4) {
        assert.equal(finished, false, `${label}: mesh must stay alive while trailing station is outside`);
        assert.ok(ffd.absorption > 0 && ffd.absorption < 1, `${label}: partial absorption must be in (0,1), got ${ffd.absorption}`);
        if (!expectFrontFirst || (ffd.pts[3].absorbed && !ffd.pts[0].absorbed)) sawPartial = true;
      }
      if (finished) break;
    }
    assert.ok(sawPartial, `${label}: must absorb progressively${expectFrontFirst ? ' with front station p[3] before tail p[0]' : ''}`);
    assert.equal(finished, true, `${label}: all 4 stations must eventually be absorbed`);
    assert.ok(ffd.pts.every(p => p.absorbed));
    assert.ok(minY >= -0.5, `${label}: detached stations must not dive underground (minY=${minY.toFixed(1)})`);
    assert.ok(maxR <= startR + 1.0, `${label}: spiraling stations must stay strictly inward without outward slingshot (maxR=${maxR.toFixed(1)} vs ${startR.toFixed(1)})`);
    if (ALIEN_TUNING.activeSwirl <= 0.01) {
      assert.ok(minX > -well.Rx * 0.4, `${label}: straight-in stations must not slingshot across the dome (minX=${minX.toFixed(1)})`);
    }
  }

  // 3) Survivor retention: pinch-off before 0.72 releases warped building under gravity instead of deleting it
  const bSurv = { cx: 280, cz: 0, cut: 0, base: 0, L: 60, w: 18, t: 0, cageDetached: true, cageFractureAt: 0.1 };
  const ffdSurv = createFfdLattice(bSurv, well, { ductility: 0.25 });
  for (let i = 0; i < 20; i++) stepFfdLattice(ffdSurv, bSurv, well, evalAnomalySDF, 1 / 60, () => 0);
  assert.ok(ffdSurv.absorption < 0.72);
  const doneAfterPinch = stepFfdLattice(ffdSurv, bSurv, { ...well, active: false }, evalAnomalySDF, 1 / 60, () => 0);
  assert.equal(doneAfterPinch, false, 'survivor outside pinch-off must NOT vanish on the closure tick');
  assert.equal(ffdSurv.released, true, 'survivor must transition to released gravity fall');

  // 4) One-shot localized subdivision: coarse 30 m wall subdivides while preserving UV & integer aMeta; fine 2 m wall returns null
  const coarse = new THREE.BufferGeometry();
  coarse.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 30, 0, 0, 30, 30, 0, 0, 0, 0, 30, 30, 0, 0, 30, 0]), 3));
  coarse.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]), 2));
  coarse.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  coarse.setAttribute('aMeta', new THREE.BufferAttribute(new Float32Array([
    10, 7, 3, 2, 10, 7, 3, 2, 10, 7, 3, 2,
    10, 7, 3, 2, 10, 7, 3, 2, 10, 7, 3, 2,
  ]), 4));
  const sub = buildSubdividedOwnerGeometry(coarse, 10, 6.0, 500);
  assert.ok(sub, 'coarse 30 m wall must be subdivided');
  assert.ok(sub.index.count / 3 > 2, `expected > 2 tris, got ${sub.index.count / 3}`);
  const sPos = sub.attributes.position, sUv = sub.attributes.uv, sMeta = sub.attributes.aMeta;
  for (let i = 0; i < sPos.count; i++) {
    assert.ok(Math.abs(sUv.getX(i) - sPos.getX(i) / 30) < 1e-4, 'UV.x must interpolate cleanly');
    assert.ok(Math.abs(sUv.getY(i) - sPos.getY(i) / 30) < 1e-4, 'UV.y must interpolate cleanly');
    assert.equal(sMeta.getX(i), 10, 'owner fid in aMeta.x must stay exact');
    assert.equal(sMeta.getY(i), 7, 'packed aMeta.y must stay exact');
  }
  sub.dispose();
  coarse.dispose();

  const fine = new THREE.BufferGeometry();
  fine.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 2, 0, 0, 0, 2, 0]), 3));
  fine.setAttribute('aMeta', new THREE.BufferAttribute(new Float32Array([10, 0, 0, 0, 10, 0, 0, 0, 10, 0, 0, 0]), 4));
  assert.equal(buildSubdividedOwnerGeometry(fine, 10, 6.0, 500), null, 'already-fine 2 m mesh must return null');
  fine.dispose();
});

test('v8 Slab containment, pointed-tip silhouette, straight cross-region march, and oxygen-deprivation sideways death', async () => {
  resetAlienTuning();
  const resources = createResourceRegistry();
  const terrainEngine = createTerrainEngine({ mode: 'flat', slab: [-4450, -1985, 1185, 7150] });
  const scene = new THREE.Scene();
  const ctx = {
    resources, scene, terrain: terrainEngine, CFG: { mobileLite: false },
    SX0: -4450, SZ0: -1985, SX1: 1185, SZ1: 7150,
    U: {}, getGroundY: () => 0, analyticalPicker: { setSupportedHeight() {}, buildingsInBox: () => [], pickRay: () => [] },
    inRing: () => false, waterSurfaces: [], fountainBasins: [],
  };
  const sim = createSimulation(ctx);
  const terrain = createTerrain(ctx, sim);
  const debris = await createDebris(ctx, sim, { lazyPhysics: true });
  const lattice = createFractureLattice(ctx, sim);
  const mpm = createGranularMPM(ctx, sim);
  const mp = createMultiphysics(ctx, sim);
  sim.install('terrain', terrain);
  sim.install('debris', debris);
  sim.install('lattice', lattice);
  sim.install('granular', mpm);
  sim.install('multiphysics', mp);
  const alien = createAlienIncursion(ctx, sim);
  sim.install('alien', alien);

  // 1) Slab bounds containment: outside spawns/debris/fractures/MPM/rifts are rejected or strictly clamped inside slab
  assert.equal(sim.inside(0, 0), true);
  assert.equal(sim.inside(1500, 0), false);
  assert.equal(debris.spawn({ x: 1800, y: 2, z: 0, sx: 2, sy: 2, sz: 2, vx: 0, vy: 5, vz: 0, color: 0xffffff, material: 'concrete', seed: 1 }), false, 'debris.spawn must reject off-slab coordinates');
  assert.equal(lattice.spawnLattice(99, 1800, 0, 0, 48, 7), null, 'fracture lattice must reject off-slab emergence');
  mpm.activateAt(1800, 0, 0, 48, 'emergence', null);
  assert.equal(mpm.stats().active, 0, 'granular MPM must emit zero particles outside slab');
  terrain.emergenceBreach({ id: 'out-b', x: 1800, y: 0, z: 0, R: 60, depth: 12, seed: 3 });
  assert.equal(debris.stats().active, 0, 'emergenceBreach outside slab must spawn zero slabs');
  const rid = alien.openDebugRift('colossus', 5000, -5000, 42);
  const rift = alien.rifts.find(r => r.id === rid);
  assert.ok(rift && sim.inside(rift.x, rift.z, 50), `openDebugRift must clamp strictly inside slab (got ${rift?.x}, ${rift?.z})`);
  alien.reset();

  // Class III Titan Incursion spawned right next to the eastern slab edge must stay 100% inside slab
  assert.equal(alien.trigger(ALIEN_PROFILES.incursion, { x: 1170, y: 0, z: -1960 }, 5150, 0), true);
  assert.equal(alien.units.length, 3);
  for (const u of alien.units) {
    const es = u.rig.state.emergeSite;
    assert.ok(sim.inside(es.x, es.z, 100), `Class III unit ${u.id} must emerge inside slab (got ${es.x}, ${es.z})`);
  }
  alien.reset();

  // 2) Razor-sharp spear foot tip has zero blocky BoxGeometry bricks or glowing TorusGeometry cuffs & FOOT_ANKLE_HEIGHT_U === 2.1
  assert.equal(FOOT_ANKLE_HEIGHT_U, 2.1);
  const visRig = createTripodEntity(ALIEN_PROFILES.colossus, { x: 0, y: 0, z: 0 }, 11, 0, { groundAt: () => 0 });
  const visScope = resources.createScope('test-v8-vis');
  const vis = createTripodVisual(ctx, visScope, visRig);
  let anchorBoxes = 0, anchorTori = 0, anchorMeshes = 0;
  vis.root.traverse(obj => {
    if (obj.name === 'disaster-tripod-anchor-part' && obj.isMesh) {
      anchorMeshes++;
      if (obj.geometry?.type === 'BoxGeometry') anchorBoxes++;
      if (obj.geometry?.type === 'TorusGeometry') anchorTori++;
    }
  });
  assert.ok(anchorMeshes >= 9, `expected 3 pointed spear tip assemblies (got ${anchorMeshes} parts)`);
  assert.equal(anchorBoxes, 0, 'pointed tripod spear tips must contain ZERO blocky BoxGeometry shoes');
  assert.equal(anchorTori, 0, 'pointed tripod spear tips must contain ZERO TorusGeometry ankle collar blobs');
  visScope.dispose();

  // 3) Low-slung glossy rift dome proportions (~0.58 Ry/Rx) & compact shortened lifetime
  for (const k of ['colossus', 'titan', 'incursion']) {
    const p = ALIEN_PROFILES[k];
    const ratio = p.domeRy / p.domeRx;
    assert.ok(ratio >= 0.54 && ratio <= 0.64, `${k} domeRy/domeRx (${ratio.toFixed(2)}) must match low-slung reference dome`);
    assert.ok(p.lifetime >= 60 && p.lifetime <= 120, `${k} lifetime (${p.lifetime} s) must stay concise before oxygen death`);
  }

  // 4) Straight cross-region locomotion + oxygen-deprivation sideways fall -> permanent DEAD corpse (cleared only on reset)
  let deathStarted = false, deathImpacted = false;
  const waypoints = [
    { id: 'central', x: -39, z: -908 },
    { id: 'south_mid', x: -840, z: 2940 },
    { id: 'south_scbd', x: -1650, z: 4850 },
    { id: 'west_cp', x: -3600, z: 20 },
  ];
  const rig = createTripodEntity(ALIEN_PROFILES.colossus, { x: -100, y: 0, z: -400 }, 202608, 0, {
    groundAt: () => 0,
    queryBuildings: () => [],
    inside: (x, z) => sim.inside(x, z),
    clampInside: (x, z, m) => sim.clampInside(x, z, m),
    regionWaypoints: waypoints,
    isRiftVoid: () => false,
    onDeathStart: () => { deathStarted = true; },
    onDeathImpact: () => { deathImpacted = true; },
  });
  let sawDying = false, sawDead = false, roamTicks = 0, headingJumps = 0, prevHeading = null;
  let roamStart = null, roamEnd = null;
  const wrap = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
  for (let t = 0; t < 9600; t++) {
    rig.step(1 / 60);
    assert.ok(sim.inside(rig.state.pelvis.x, rig.state.pelvis.z), 'pelvis must stay inside slab at all times');
    for (const L of rig.state.legs) {
      assert.ok(sim.inside(L.x, L.z), 'every foot must stay inside slab at all times');
    }
    if (rig.state.phase === 'ROAMING' && rig.state.attacksDone === 0) {
      roamTicks++;
      if (!roamStart) roamStart = { x: rig.state.pelvis.x, z: rig.state.pelvis.z };
      roamEnd = { x: rig.state.pelvis.x, z: rig.state.pelvis.z };
      if (prevHeading != null && Math.abs(wrap(rig.state.headingYaw - prevHeading)) > 0.015) headingJumps++;
      prevHeading = rig.state.headingYaw;
    }
    if (rig.state.phase === 'DYING') sawDying = true;
    if (rig.state.phase === 'DEAD') { sawDead = true; break; }
  }
  assert.ok(roamTicks > 60 && headingJumps === 0, `heading must evolve smoothly without sudden jumps (jumps=${headingJumps})`);
  const roamDist = Math.hypot(roamEnd.x - roamStart.x, roamEnd.z - roamStart.z);
  assert.ok(roamDist > 55, `tripod must march decisively forward during initial roam (moved ${roamDist.toFixed(1)} m)`);
  assert.ok(sawDying && sawDead, 'tripod must transition through DYING -> DEAD from oxygen deprivation');
  assert.equal(deathStarted, true, 'onDeathStart must fire');
  assert.equal(deathImpacted, true, 'onDeathImpact must fire on sideways slam');
  const deadUp = yxzUp(rig.state.pitch, rig.state.yaw, rig.state.roll, { x: 0, y: 0, z: 0 });
  const deadTilt = Math.acos(Math.max(-1, Math.min(1, deadUp.y)));
  assert.ok(deadTilt >= 1.25, `fallen tripod must topple onto ground (tilt=${deadTilt.toFixed(2)} rad, variant=${rig.state.deathVariant})`);
  assert.equal(rig.state.dead, true);
  assert.equal(rig.state.done, false, 'dead tripod carcass must remain permanent (done === false) until reset');
  assert.equal(rig.state.coreGlow, 0, 'dead tripod core lights must be completely extinguished');

  // Verify alien-incursion controller keeps dead carcass until reset(), and hasActive() clears once residual rift rebound settles
  assert.equal(alien.trigger({ ...ALIEN_PROFILES.colossus, lifetime: 36 }, { x: 0, y: 0, z: 0 }, 99, 0), true);
  for (let t = 0; t < 7200; t++) {
    sim.time += 1 / 60;
    alien.step(1 / 60);
    if (alien.units[0]?.rig.state.dead && !alien.hasActive()) break;
  }
  assert.equal(alien.units.length, 1, 'dead tripod unit must stay permanently in alien.units');
  assert.equal(alien.units[0].rig.state.dead, true);
  assert.equal(alien.rifts.length, 0, 'all rifts must be closed once dead');
  assert.equal(alien.hasActive(), false, 'hasActive() must return false once all tripods are dead and rifts/rebounds settle');
  alien.reset();
  assert.equal(alien.units.length, 0, 'reset() must purge permanent dead tripod carcasses');

  resources.dispose?.();
});


test('v9 Smooth deterministic curved-leg emergence, cooldown restraint, closing-rift warp-gulp, and uSlabBounds culling', () => {
  // 1) Smooth C1 curved-leg emergence, zero per-tick RNG drift (exact determinism), continuous coreGlow, & >= 20 s cooldown after 1st shot
  const opts = {
    groundAt: () => 0,
    queryBuildings: () => [],
    inside: (x, z) => x >= -4000 && x <= 1000 && z >= -1900 && z <= 7000,
    clampInside: (x, z, m = 0) => ({ x: Math.max(-4000 + m, Math.min(1000 - m, x)), z: Math.max(-1900 + m, Math.min(7000 - m, z)) }),
    regionWaypoints: [{ id: 's', x: -500, z: 4500 }],
    isRiftVoid: () => false,
  };
  const rigA = createTripodEntity(ALIEN_PROFILES.colossus, { x: 0, y: 0, z: -200 }, 9091, 0, opts);
  const rigB = createTripodEntity(ALIEN_PROFILES.colossus, { x: 0, y: 0, z: -200 }, 9091, 0, opts);
  let prevBz = null, prevLy = null, prevPhase = null, maxBzStep = 0, maxLegYStep = 0, awakenEntryGlow = null, firstPostShotCooldown = null;
  let sawFirstAttack = false;
  for (let t = 0; t < 3600; t++) {
    rigA.step(1 / 60);
    if (t < 600) {
      rigB.step(1 / 60);
      assert.equal(rigA.state.pelvis.y, rigB.state.pelvis.y, `emergence pelvis.y must be deterministic at tick ${t}`);
      for (let k = 0; k < 3; k++) {
        assert.equal(rigA.state.legs[k].bezier.p1.y, rigB.state.legs[k].bezier.p1.y, `leg ${k} bz.p1.y must be deterministic at tick ${t}`);
      }
    }
    const st = rigA.state;
    if (prevPhase === 'EMERGENCE' && st.phase === 'AWAKENING' && awakenEntryGlow == null) {
      awakenEntryGlow = st.coreGlow;
    }
    if (st.phase === 'EMERGENCE') {
      const curBz = st.legs.map(L => [L.bezier.p1.x, L.bezier.p1.y, L.bezier.p1.z, L.bezier.p2.x, L.bezier.p2.y, L.bezier.p2.z]);
      const curLy = st.legs.map(L => L.y);
      if (prevBz) {
        for (let k = 0; k < 3; k++) {
          const d1 = Math.hypot(curBz[k][0] - prevBz[k][0], curBz[k][1] - prevBz[k][1], curBz[k][2] - prevBz[k][2]);
          const d2 = Math.hypot(curBz[k][3] - prevBz[k][3], curBz[k][4] - prevBz[k][4], curBz[k][5] - prevBz[k][5]);
          maxBzStep = Math.max(maxBzStep, d1, d2);
          maxLegYStep = Math.max(maxLegYStep, Math.abs(curLy[k] - prevLy[k]));
        }
      }
      prevBz = curBz;
      prevLy = curLy;
    } else {
      prevBz = null;
      prevLy = null;
    }
    if (st.attacksDone >= 1 && !sawFirstAttack && st.phase === 'ROAMING') {
      sawFirstAttack = true;
      firstPostShotCooldown = st.attackCooldown;
    }
    prevPhase = st.phase;
  }
  assert.ok(maxBzStep < 14, `emergence Bezier control points must move smoothly without snaps (maxStep=${maxBzStep.toFixed(2)} m/tick)`);
  assert.ok(maxLegYStep < 10, `emergence foot Y must stay continuous with zero breach snap (maxLegYStep=${maxLegYStep.toFixed(2)} m/tick)`);
  assert.ok(awakenEntryGlow != null && awakenEntryGlow <= 0.35, `coreGlow entering AWAKENING must stay <= 0.35 (got ${awakenEntryGlow})`);
  assert.ok(firstPostShotCooldown != null && firstPostShotCooldown >= 18, `post-shot attackCooldown must curb rift spam (got ${firstPostShotCooldown})`);

  // 2) uSlabBounds populated from ctx.SX0/SZ0/SX1/SZ1 + closing-rift residual warp-gulp (no instant pop at absorption = 0.75)
  const resources = createResourceRegistry();
  const terrainEngine = createTerrainEngine({ mode: 'flat' });
  const scene = new THREE.Scene();
  const ctx = {
    resources, scene, terrain: terrainEngine, CFG: { mobileLite: true },
    SX0: -1000, SZ0: -500, SX1: 1000, SZ1: 500,
    U: {}, getGroundY: () => 0,
    analyticalPicker: { setSupportedHeight() {}, buildingsInBox: () => [] },
    inRing: () => false, waterSurfaces: [], fountainBasins: [],
  };
  const cu = craterUniforms(ctx);
  assert.deepEqual(Array.from(cu.uSlabBounds.value), [-1000, -500, 1000, 500], 'uSlabBounds must mirror ctx slab extents');

  const sim = createSimulation(ctx);
  const collapses = createCollapses(ctx, sim);
  const well = { id: 'rift:7', mode: 'gravity_inward', x: 0, y: 12, baseY: 0, z: 0, Rx: 55, Ry: 32, Rz: 55, targetRx: 55, pullRadius: 240, pullG: 140, spinSign: 1, strength: 1, terminalK: 1, collapsing: false, active: true };
  sim.gravityWells.push(well);
  const bld = makeBuilding('gulp-1', 501, 110, -10, 130, 10, 0, 48, 'concrete');
  const rec = { id: bld.id, fid: bld.fid, entity: bld, state: 4, cutY: 0, pitch: 3.4, facing: 'concrete', material: 'concrete', seed: 42, pressure: 0.9, dx: -1, dz: 0, arch: {} };
  sim.ledger.entities.set(bld.id, rec);
  const body = collapses.release(rec, 48, { implode: true, riftId: 7, x: 0, z: 0, seed: 42 });
  assert.ok(body && body.ffd);
  const sliceCount = collapses.bodies.length;
  assert.equal(sliceCount, 2, '48 m tower must split into 2 stacked vertical FFD sections (crown tears free first)');
  collapses.step(1 / 60);
  body.ffd.absorption = 0.75;
  well.active = false;
  collapses.step(1 / 60);
  assert.equal(collapses.bodies.length, sliceCount, 'FFD bodies at absorption=0.75 must NOT instantly vanish on first tick after rift closes');
  assert.equal(body.gulpActive, true, 'closing rift must engage residual warp-gulp on mid-flight FFD body');
  let maxScaleEnd = 1, gulpTicks = 1;
  for (let t = 0; t < 45 && collapses.bodies.length > 0; t++) {
    collapses.step(1 / 60);
    maxScaleEnd = Math.max(...body.ffd.pts.map(p => p.scale));
    gulpTicks++;
  }
  assert.equal(collapses.bodies.length, 0, 'residual warp-gulp must finish absorbing body within ~0.42 s');
  assert.ok(gulpTicks >= 10 && gulpTicks <= 35, `gulp duration should be snappy (~0.2-0.5 s, got ${gulpTicks} ticks)`);
  assert.ok(maxScaleEnd < 0.12, `residual warp-gulp must taper stations toward pinch point (maxScale=${maxScaleEnd.toFixed(3)})`);

  // 3) Implode pool cap (RIFT_LITE_BODIES = 96) drops cleanly with 0 evictions & never pops live FFD bodies
  well.active = true;
  for (let i = 0; i < 105; i++) {
    const b = makeBuilding(`cap-${i}`, 600 + i, 80 + (i % 10) * 15, -50 + Math.floor(i / 10) * 15, 90 + (i % 10) * 15, -40 + Math.floor(i / 10) * 15, 0, 20, 'concrete');
    const r = { id: b.id, fid: b.fid, entity: b, state: 4, cutY: 0, pitch: 3.4, facing: 'concrete', material: 'concrete', seed: 100 + i, pressure: 0.9, dx: -1, dz: 0, arch: {} };
    sim.ledger.entities.set(b.id, r);
    collapses.release(r, 20, { implode: true, riftId: 7, x: 0, z: 0, seed: 100 + i });
  }
  assert.equal(collapses.stats().evicted, 0, 'implode pool must never evict mid-flight FFD buildings');
  assert.ok(collapses.stats().dropped > 0, 'excess buildings past RIFT_LITE_BODIES must be dropped gracefully');
  // Closed riftId must also return null from release()
  well.active = false;
  const late = makeBuilding('late-1', 999, 80, 0, 90, 10, 0, 20, 'concrete');
  const lateRec = { id: late.id, fid: late.fid, entity: late, state: 4, cutY: 0, pitch: 3.4, facing: 'concrete', material: 'concrete', seed: 99, pressure: 0.9, dx: -1, dz: 0, arch: {} };
  collapses.reset();
  assert.equal(collapses.release(lateRec, 20, { implode: true, riftId: 7, x: 0, z: 0, seed: 99 }), null, 'release with closed riftId must return null');

  // 4) structures.js drops zombie riftId waves once their well closes (zero post-close building cuts)
  const farBld = makeBuilding('zombie-1', 998, 220, -10, 240, 10, 0, 30, 'concrete');
  const sCtx = {
    ...ctx, CFG: { mobileLite: false },
    analyticalPicker: { setSupportedHeight() {}, buildingsInBox: () => [farBld] },
  };
  const sSim = createSimulation(sCtx);
  sSim.query = () => [farBld];
  const structures = createStructures(sCtx, sSim);
  sSim.install('structures', structures);
  const sWell = { ...well, id: 'rift:9', active: true, collapsing: false };
  sSim.gravityWells.push(sWell);
  let damageCalls = 0;
  const origDmg = sSim.damage;
  sSim.damage = (...a) => { damageCalls++; return origDmg?.(...a); };
  structures.impact({ id: 'rift:9:g1', riftId: 9, implode: true, x: 0, y: 0, z: 0, reach: 300, outer: 320, crater: 0, depth: 0, speed: 500, strength: 1.5, seed: 9, time: sSim.time });
  assert.equal(structures.stats().waves, 1, 'live rift must queue its gravity wave');
  sWell.collapsing = true;
  sSim.time += 1.0;
  structures.step(0.05);
  assert.equal(structures.stats().waves, 0, 'collapsing/closed rift wave must be dropped before cutting intact buildings');
  assert.equal(damageCalls, 0, 'dropped zombie rift wave must cause zero post-close damage');
  structures.reset();

  // 5) Off-slab mobility.wreck is rejected cleanly (positive control: adjacent in-slab car still wrecks)
  const offCar = { x: 1005, z: 0, y: 0, yaw: 0, kind: 'car', id: 'off-1' };
  const inCar = { x: 995, z: 0, y: 0, yaw: 0, kind: 'car', id: 'in-1' };
  const pGrid = new Map();
  pGrid.set(((Math.floor(1000 / 240) + 1024) << 12) | (Math.floor(0 / 240) + 1024), [offCar, inCar]);
  const mCtx = {
    ...ctx, EDGE_TILES: [], PED_TILES: [], VEH: [], PEDS: [], TRAINS: [],
    WORLD_ANCHORS: { parkedVehicles: [offCar, inCar] },
    trafficHazards: { parkedGrid: () => pGrid, forecourt: [], release() {}, attachBody() {}, detachBody() {} },
  };
  const mSim = createSimulation(mCtx);
  const mob = createMobility(mCtx, mSim);
  mSim.install('mobility', mob);
  mSim.gravityWells.push({ ...well, id: 'rift:8', x: 980, z: 0, active: true });
  mob.impact({ id: 'rift:8:g1', riftId: 8, implode: true, x: 1000, y: 0, z: 0, reach: 120, outer: 140, crater: 0, depth: 0, speed: 1400, strength: 2.0, seed: 5, time: mSim.time });
  for (let t = 0; t < 30; t++) { mSim.time += 1 / 60; mob.step(1 / 60); }
  assert.ok(!offCar._wreck, 'off-slab vehicle (x=1005 > SX1=1000) must remain unwrecked');
  assert.ok(!!inCar._wreck, 'in-slab control vehicle (x=995 < SX1=1000) must wreck normally');
  mob.reset();
  resources.dispose?.();
});


test('v10 Sculpted non-round helmet, mandatory HRTF binaural audio, C2 swing arc, hidden-until-uplift lattice, mass-scaled death plume, and flat rubble', () => {
  const resources = createResourceRegistry();
  const terrainEngine = createTerrainEngine({ mode: 'flat', slab: [-4450, -1985, 1185, 7150] });
  const scene = new THREE.Scene();
  const bursts = [];
  const ctx = {
    resources, scene, terrain: terrainEngine, CFG: { mobileLite: false },
    SX0: -4450, SZ0: -1985, SX1: 1185, SZ1: 7150,
    U: {}, getGroundY: () => 0,
    analyticalPicker: { setSupportedHeight() {}, buildingsInBox: () => [], pickRay: () => [] },
    inRing: () => false, waterSurfaces: [], fountainBasins: [],
  };

  // 1) Sculpted swept-back helmet (NOT a symmetric round sphere) + 12-rib waist radiator + razor-sharp tips
  const rig = createTripodEntity(ALIEN_PROFILES.colossus, { x: 0, y: 0, z: 0 }, 17, 0, { groundAt: () => 0 });
  const visScope = resources.createScope('v10-vis');
  const vis = createTripodVisual(ctx, visScope, rig);
  let visorGeo = null, hullCount = 0;
  vis.root.traverse(o => {
    if (o.name === 'disaster-tripod-visor') visorGeo = o.geometry;
    if (o.name === 'disaster-tripod-hull' && o.isMesh) hullCount++;
  });
  assert.ok(visorGeo);
  const pos = visorGeo.attributes.position;
  let minZ = Infinity, maxZ = -Infinity, maxBackY = -Infinity, maxFrontY = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i), y = pos.getY(i);
    if (z < minZ) { minZ = z; maxBackY = y; }
    if (z > maxZ) { maxZ = z; maxFrontY = y; }
  }
  assert.ok(Math.abs(minZ) > maxZ * 1.08, `sculpted helmet must sweep backward past front face (minZ=${minZ.toFixed(2)}, maxZ=${maxZ.toFixed(2)})`);
  assert.ok(maxBackY > maxFrontY + 0.8, `swept-back crest must sit higher than front nose (backY=${maxBackY.toFixed(2)}, frontY=${maxFrontY.toFixed(2)})`);
  assert.ok(hullCount >= 28, `restored pelvis radiator & cheek pods must add full detail parts (got ${hullCount})`);
  visScope.dispose();

  // 2) Mandatory HRTF binaural audio + dominant heroBus walking/stomp mix + dead silence
  const voiceCalls = [];
  const makeParam = v => ({ value: v, setValueAtTime(x) { this.value = x; }, setTargetAtTime(x) { this.value = x; }, cancelScheduledValues() {} });
  const mockAc = {
    sampleRate: 22050, currentTime: 0,
    createBuffer: (ch, len) => ({ duration: len / 22050, getChannelData: () => new Float32Array(len) }),
    createBufferSource: () => ({ buffer: null, loop: false, loopStart: 0, playbackRate: makeParam(1), connect() {}, disconnect() {}, start() {}, stop() {}, onended: null }),
    createGain: () => ({ gain: makeParam(1), context: mockAc, connect() {}, disconnect() {} }),
  };
  const mockMix = {
    context: mockAc,
    frame: { camX: 0, earY: 60, camZ: 250, rightX: 1, rightZ: 0, fwdX: 0, fwdZ: -1, zNorm: 1 },
    state: { wetK: 0, canyonH: 30, nightK: 0 },
    createVoice(hero, forceHrtf) {
      const panner = { panningModel: 'equalpower' };
      const rec = { hero: !!hero, forceHrtf: !!forceHrtf, panner, lastPr: null };
      voiceCalls.push(rec);
      return { input: { context: mockAc }, panner, update(pr) { rec.lastPr = { ...pr }; }, dispose() {} };
    },
  };
  const aSim = { time: 0 };
  const audio = createAlienAudio({ audio: { spatialMix: mockMix } }, aSim);
  audio.gait('u1', { pelvis: { x: 180, y: 120, z: 200 }, scaleK: 5.26, seed: 1, emergeK: 1, speed: 12, loadShift: 0.5, chargeK: 0, gaitPhase: 0, spec: ALIEN_PROFILES.colossus });
  audio.footContact({ x: -200, y: 0, z: 200, loadK: 0.6, scaleK: 5.26, leg: 0, seed: 1, time: 0, crushed: [] });
  assert.ok(audio.duck() > 0.35, `colossal tripod gait & footstep must duck Jakarta city ambient (got ${audio.duck().toFixed(3)})`);
  for (let s = 1; s <= 12; s++) {
    aSim.time = s * 0.1;
    audio.step(true);
  }
  assert.ok(voiceCalls.length >= 2, `expected gait + footstep voices (got ${voiceCalls.length})`);
  for (const vc of voiceCalls) {
    assert.equal(vc.forceHrtf, true, 'every alien voice must request mandatory forceHrtf binaural panning');
    assert.equal(vc.panner.panningModel, 'HRTF', 'alien voice panner must be forced to HRTF');
    assert.equal(vc.hero, true, 'walking gait & footstep voices must route through heroBus to dominate city ambience');
  }
  assert.ok(voiceCalls[0].lastPr.hrtfX > 0, 'tripod to the right (+X) must pan into right ear');
  const stepVc = voiceCalls.find(v => v.lastPr.hrtfX < 0);
  assert.ok(stepVc, 'footstep to the left (-X) must pan into left ear');
  audio.gait('u1', { dead: true, phase: 'DEAD', pelvis: { x: 0, y: 0, z: 0 } });
  assert.equal(audio.stats().gaitVoices, 0, 'dead tripod must immediately release gait drone');
  audio.reset();

  // 3) Fracture lattice spawns flush-hidden tiles until uplift/strain, and keeps thickness <= 1.5 m
  const sim = createSimulation(ctx);
  const lattice = createFractureLattice(ctx, sim);
  const lat = lattice.spawnLattice(1, 0, 0, 0, 48, 7);
  assert.ok(lat && lat.tiles.length > 0);
  assert.ok(lat.tiles.every(t => t.mesh.visible === false), 'un-lifted emergence lattice tiles must start hidden');
  assert.ok(lat.tiles.every(t => t.thick <= 1.5), 'emergence lattice slabs must stay realistically thin (<= 1.5 m)');
  lattice.reset();

  // 4) Mass-scaled 3D fluid death plume: 310 kt Titan emits strictly denser/wider bursts than 42 kt Colossus
  sim.install('terrain', createTerrain(ctx, sim));
  sim.install('debris', createDebris(ctx, sim, { lazyPhysics: true }));
  sim.install('lattice', lattice);
  sim.install('multiphysics', createMultiphysics(ctx, sim));
  sim.effects = { injectFluidBurst: b => bursts.push(b), footContactFluid() {}, footWaterSplash() {} };
  const alien = createAlienIncursion(ctx, sim);
  sim.install('alien', alien);
  const measureDeath = (profile, seed) => {
    bursts.length = 0;
    alien.trigger({ ...profile, lifetime: 36 }, { x: 0, y: 0, z: 0 }, seed, sim.time);
    for (let t = 0; t < 4800; t++) {
      sim.time += 1 / 60;
      alien.step(1 / 60);
      if (alien.units[0]?.rig.state.dead) break;
    }
    const prio = bursts.filter(b => b.priority && b.aftermath && b.dur >= 1.2);
    const maxFine = Math.max(0, ...prio.map(b => b.fine || 0));
    const maxR = Math.max(0, ...prio.map(b => b.r || 0));
    alien.reset();
    return { count: prio.length, maxFine, maxR };
  };
  const dCol = measureDeath(ALIEN_PROFILES.colossus, 301);
  const dTit = measureDeath(ALIEN_PROFILES.titan, 302);
  assert.ok(dCol.count >= 7, `colossus death crash must emit spine + lateral 3D fluid plumes (got ${dCol.count})`);
  assert.ok(dTit.maxFine > dCol.maxFine * 1.18 && dTit.maxFine < dCol.maxFine * 1.65,
    `310 kt titan death plume fine (${dTit.maxFine.toFixed(2)}) must scale sub-linearly with mass above colossus (${dCol.maxFine.toFixed(2)}) without over-thickening optical depth`);
  assert.ok(dTit.maxR > dCol.maxR * 1.8, `310 kt titan death plume radius (${dTit.maxR.toFixed(1)}) must scale above colossus (${dCol.maxR.toFixed(1)})`);

  // 5) Fallback non-absorbed FFD rubble produces flat rotated slabs, never stacked 5x3x5 cubes
  const spawnedDebris = [];
  const rSim = createSimulation(ctx);
  rSim.debris = { spawn: d => { spawnedDebris.push(d); return true; } };
  const col = createCollapses(ctx, rSim);
  const farWell = { id: 'rift:99', mode: 'gravity_inward', x: 0, y: 10, baseY: 0, z: 0, Rx: 40, Ry: 24, targetRx: 40, pullRadius: 900, pullG: 80, spinSign: 1, strength: 1, active: true };
  rSim.gravityWells.push(farWell);
  const bld = makeBuilding('rub-1', 808, 420, -10, 440, 10, 0, 32, 'concrete');
  const rec = { id: bld.id, fid: bld.fid, entity: bld, state: 4, cutY: 0, pitch: 3.4, facing: 'concrete', material: 'concrete', seed: 77, pressure: 0.9, dx: -1, dz: 0, arch: {} };
  rSim.ledger.entities.set(bld.id, rec);
  const body = col.release(rec, 32, { implode: true, riftId: 99, x: 0, z: 0, seed: 77 });
  farWell.active = false;
  for (let t = 0; t < 900 && !spawnedDebris.length; t++) { rSim.time += 1 / 60; col.step(1 / 60); }
  assert.ok(spawnedDebris.length > 0, `far non-gulped FFD building should settle into rubble slabs (gulp=${body?.gulpActive}, rem=${col.bodies.length})`);
  const angles = new Set(spawnedDebris.map(d => d.angle.toFixed(3)));
  assert.ok(angles.size >= 2, 'rubble slabs must have varied seeded yaw angles (never identical angle=0)');
  assert.ok(spawnedDebris.every(d => d.sy <= 0.5 && d.sx <= 3.5), 'rubble slabs must stay flat and jagged (no 5x3x5 cubes)');
  col.reset();

  resources.dispose?.();
});

test('v11 Surface-conforming lightning scorch, preserved alien rift uniforms, tucked cut-only skirts, clamped heave dome, and Monas slab clearance', async () => {
  const { readFile } = await import('node:fs/promises');
  const resources = createResourceRegistry();
  const terrainEngine = createTerrainEngine({ mode: 'flat' });
  const scene = new THREE.Scene();
  const ctx = {
    resources, scene, terrain: terrainEngine,
    U: {}, getGroundY: (x, z) => terrainEngine.getGroundY(x, z),
    SX0: -2600, SZ0: -2600, SX1: 2600, SZ1: 2600,
    analyticalPicker: { setSupportedHeight() {}, buildingsInBox: () => [] },
    inRing: () => false, waterSurfaces: [], fountainBasins: [],
  };
  const sim = createSimulation(ctx);
  const terr = createTerrain(ctx, sim);
  const quake = createQuake(ctx, sim);
  sim.install('terrain', terr);
  sim.install('quake', quake);
  const cu = craterUniforms(ctx);

  // 1) Lightning scorch marks use uScorch (respecting leader delay) with 0 crater holes, 0 tiles, and 2.2 m ceiling
  sim.time = 3.0;
  for (let i = 0; i < 6; i++) terr.scorch({ x: -65 + i * 5, y: 0, z: -885, R: 18, seed: 10 + i, delay: 0.14, primary: i === 5 });
  assert.equal(sim.ledger.craters.length, 0, 'lightning scorch must never punch crater cuts into ledger.craters');
  assert.equal(cu.uCraterCount.value, 0, 'lightning scorch must never write uCraterCount');
  assert.equal(cu.uCraterCeiling.value, 2.2, 'lightning scorch must never raise uCraterCeiling to 180 m');
  assert.equal(terr.stats().tiles, 0, 'lightning scorch must not build replacement terrain tiles');
  assert.equal(cu.uScorchCount.value, 6);
  assert.ok(cu.uScorch.value[3] < 0, 'scorch age must remain negative before stepped leader touchdown');
  sim.time = 3.2;
  terr.render();
  assert.ok(cu.uScorch.value[3] > 0.04, 'scorch age must turn positive once stepped leader hits ground');

  // 2) Inactive quake.render() must NOT wipe alien rift uniforms (uQkRiftM[0] / uQkGap[2]) written by terrain.render()
  terr.fracture({ id: 'em-fx', x: -65, z: -885, R: 48, seed: 42, count: 6, len: 120, openDur: 2.0 });
  sim.time = 4.0;
  terr.render();
  quake.render(0);
  assert.ok(terr.hasAlienRifts());
  assert.ok(cu.uQkRiftM.value[0] > 0, `quake.render() must preserve uQkRiftM[0] while alien rifts are active (got ${cu.uQkRiftM.value[0]})`);
  assert.ok(cu.uQkGap.value[2] > 0.5, 'quake.render() must preserve beveled crack gain uQkGap[2] for alien rifts');

  // 3) Cut-only craters (footprint / implosion) tuck all sealed outside vertices below base and cap footprint cutTopY
  terr.footprint({ unitId: 1, leg: 0, x: 0, y: 0, z: 0, yaw: 0.3, padR: 12, loadK: 0.9, material: 'asphalt', seed: 7, time: sim.time });
  terr.impact({ id: 'imp-1', x: 80, y: 0, z: 80, crater: 22, depth: 8, implode: true, seed: 9, time: sim.time });
  assert.ok(cu.uCraterShape.value[2] > 0.5 && cu.uCraterShape.value[2] <= 4.0, `footprint must publish a ground-only cut ceiling (got ${cu.uCraterShape.value[2]})`);
  let flatOutsideSkirt = 0;
  scene.traverse(o => {
    if (o.name !== 'disaster-terrain-tile') return;
    const p = o.geometry.attributes.position.array;
    const cr = o.geometry.attributes.aCrust.array;
    for (let i = 0; i < p.length / 3; i++) {
      if (cr[i * 4] >= 2.0 && Math.abs(p[i * 3 + 1]) < 0.08) flatOutsideSkirt++;
    }
  });
  assert.equal(flatOutsideSkirt, 0, `cut-only craters must emit 0 coplanar y≈0 skirt verts (got ${flatOutsideSkirt})`);

  // 4) Lazy heave dome activates on heave(), leaves SEISMIC_VERT ground slabs vertically unshifted, and cleans up on reset()
  const std = { ...THREE.ShaderLib.standard, uniforms: {}, fragmentShader: 'varying vec3 vWPos;\n' + THREE.ShaderLib.standard.fragmentShader };
  installCraterShader(ctx, std);
  assert.ok(std.vertexShader.includes('uHeaveY') && std.vertexShader.includes('smoothstep(2.0, 6.0, standH)'), 'city shader heave must gate to standing tilt only');
  assert.ok(std.fragmentShader.includes('scorchAlbedo('), 'city shader must evaluate surface-conforming scorchAlbedo');
  terr.heave('h1', -65, -885, 62, 10);
  let heaveMeshes = 0;
  scene.traverse(o => { if (o.name === 'disaster-terrain-heave' && o.visible) heaveMeshes++; });
  assert.equal(heaveMeshes, 1, 'active heave must show its dedicated polar dome mesh');
  terr.reset();
  quake.render(0);
  assert.equal(cu.uScorchCount.value, 0);
  assert.equal(cu.uQkRiftM.value[0], 0);
  assert.equal(cu.uQkGap.value[2], 0);
  assert.equal(resources.getSummary().totals.geometries, 0, 'terrain.reset() must dispose heave dome & tile geometries cleanly');

  // 5) Tripod emergence smoothHeave stays clamped even under extreme lattice maxLift, with constant radius across LIGHTNING -> EMERGENCE
  resetAlienTuning();
  const heaveRadii = new Set();
  let peakHeave = 0;
  const spec = ALIEN_PROFILES.colossus;
  const ent = createTripodEntity(spec, { x: 0, z: 0 }, 42, 0, {
    groundAt: () => 0,
    onHeave: (_st, _x, _z, R, amp) => { if (amp > 0.05) { heaveRadii.add(Math.round(R * 10)); if (amp > peakHeave) peakHeave = amp; } },
    onSubsurfaceStep: () => ({ headResistance: 0.2, legResistance: [0.2, 0.2, 0.2], maxLift: 120 }),
  });
  for (let i = 0; i < 16 * 60; i++) ent.step(1 / 60);
  assert.ok(peakHeave >= spec.tripodHeight * 0.055 && peakHeave <= spec.tripodHeight * 0.085 + 0.01, `peakHeave ${peakHeave.toFixed(2)} m must stay in [0.055H, 0.085H]`);
  assert.equal(heaveRadii.size, 1, `heave radius must stay continuous across LIGHTNING -> EMERGENCE (got ${[...heaveRadii]})`);

  // 6) Monas Pelataran clearance: MONAS.rings sits strictly above 0.247 m grid strip tops; stoneLM plinth stays 4 cm below 0.22 m slab
  const monasSrc = await readFile(new URL('../src/world/landmarks/monas-hi-plazas.js', import.meta.url), 'utf8');
  assert.ok(monasSrc.includes('flatPoly(ctx.state.MONAS.rings, 0.258'), 'MONAS.rings slab must clear 0.247 m marble grid strips');
  assert.ok(monasSrc.includes('translate(x0, y / 2 - 0.04, z0)'), 'stoneLM base slab top must stay below monasPlazaMat 0.22 m');

  sim.dispose?.();
  resources.dispose?.();
});

test('v12: Velocity-driven 5-phase singularity morphing, swept wake & performance cleanup gates', async () => {
  const { readFile } = await import('node:fs/promises');
  const { createSingularityProjectiles } = await import('../src/disaster/alien-projectile.js');
  const { packRifts } = await import('../src/disaster/quake-rift.js');
  const { idleRiftProjectorMorph } = await import('../src/post/pipeline.js').catch(() => ({ idleRiftProjectorMorph: null }));

  resetAlienTuning();

  // 1) All 3 archetype profiles honor exact 5-phase timing windows
  for (const kind of ['colossus', 'titan', 'incursion']) {
    const p = ALIEN_PROFILES[kind];
    assert.ok(p.compressDur >= 0.08 && p.compressDur <= 0.12, `${kind} compressDur ${p.compressDur} must be in [0.08, 0.12] s`);
    assert.ok(p.releaseDur >= 0.03 && p.releaseDur <= 0.05, `${kind} releaseDur ${p.releaseDur} must be in [0.03, 0.05] s`);
    assert.ok(p.contactDur >= 0.05 && p.contactDur <= 0.08, `${kind} contactDur ${p.contactDur} must be in [0.05, 0.08] s`);
    assert.ok(p.formDur >= 0.15 && p.formDur <= 0.30, `${kind} formDur ${p.formDur} must be in [0.15, 0.30] s`);
  }

  // 2) Rig + Vortex strict 5-phase sequence: COMPRESSION -> RELEASE -> TRANSIT -> CONTACT -> FORMATION -> ACTIVE_ACCRETION
  const resources = createResourceRegistry();
  const scene = new THREE.Scene();
  const uRiftProj = Array.from({ length: 4 }, () => new THREE.Vector4());
  const uRiftProjMorph = Array.from({ length: 2 }, () => new THREE.Vector4(1, 1, 0, 0));
  const ctx = {
    scene, resources,
    getGroundY: () => 0,
    GRADE: { uniforms: { uRiftProj: { value: uRiftProj }, uRiftProjMorph: { value: uRiftProjMorph } } },
    SX0: -2000, SZ0: -2000, SX1: 2000, SZ1: 2000,
    CFG: {}, U: {},
  };
  let craterStages = 0;
  const sim = {
    time: 0,
    gravityWells: [],
    ledger: { zones: [], impacts: [], craters: [], entities: new Map() },
    inside: () => true,
    clampInside: (x, z) => ({ x, z }),
    applyAlienGravityStage: e => { if (e.crater > 0) craterStages++; },
  };
  const scope = resources.createScope('v12-morph');
  const vortex = createAlienVortex(ctx, sim, scope);
  const projMgr = createSingularityProjectiles(ctx, scope);

  const spec = ALIEN_PROFILES.colossus;
  let launchedPr = null, impactHandoff = null, minCompR = Infinity, maxStretch = 0, maxTaper = 0, maxWake = 0;
  let sawWakeOnly = false, minContactRy = Infinity, contactRxStart = 0, contactRxEnd = 0, formRyEnd = 0;
  const rigPhases = [];
  const riftPhases = [];
  const pushUniq = (arr, v) => { if (v && arr[arr.length - 1] !== v) arr.push(v); };

  const rig = createTripodEntity(spec, { x: 0, y: 0, z: 0 }, 9001, 0, {
    groundAt: () => 0,
    queryBuildings: () => [],
    inside: () => true,
    clampInside: (x, z) => ({ x, z }),
    isRiftVoid: () => false,
    onProjectileLaunch: (_st, pr) => { launchedPr = { releaseDur: pr.releaseDur, transitDur: pr.transitDur, flightDur: pr.flightDur }; },
    onProjectileImpact: (st, x, y, z, handoff) => {
      impactHandoff = handoff;
      const rid = vortex.openRift(spec, x, y, z, 777, st, handoff);
      const r0 = vortex.rifts[0];
      contactRxStart = r0.Rx;
      return rid;
    },
  });

  // Step through emergence, roam, charge, fire, and full rift formation at fine 120 Hz to capture 40 ms RELEASE cleanly
  const dt = 1 / 120;
  for (let i = 0; i < 120 * 75; i++) {
    sim.time += dt;
    rig.step(dt);
    vortex.step(dt);
    projMgr.sync([rig]);
    const pr = rig.state.projectile;
    if (pr.morphPhase !== 'IDLE' && pr.morphPhase !== 'CONTACT') pushUniq(rigPhases, pr.morphPhase);
    if (pr.morphPhase === 'COMPRESSION') {
      minCompR = Math.min(minCompR, uRiftProj[0].w);
      assert.ok(uRiftProj[0].w > 0, 'COMPRESSION bead must publish nonzero uRiftProj radius');
    }
    if (pr.active) {
      maxStretch = Math.max(maxStretch, uRiftProjMorph[0].x);
      maxTaper = Math.max(maxTaper, uRiftProjMorph[0].z);
      maxWake = Math.max(maxWake, uRiftProj[1].w);
    } else if (uRiftProj[0].w === 0 && uRiftProjMorph[0].w > 0.05 && uRiftProj[1].w > 0.5) {
      sawWakeOnly = true;
    }
    if (vortex.rifts.length) {
      const r = vortex.rifts[0];
      pushUniq(riftPhases, r.phase);
      if (r.phase === 'CONTACT') {
        minContactRy = Math.min(minContactRy, r.Ry);
        contactRxEnd = Math.max(contactRxEnd, r.Rx);
      } else if (r.phase === 'FORMATION') {
        formRyEnd = r.Ry;
      } else if (r.phase === 'ACTIVE_ACCRETION' && r.age > 1.2) {
        break;
      }
    }
  }
  assert.ok(launchedPr, 'tripod must discharge projectile');
  assert.ok(launchedPr.releaseDur >= 0.03 && launchedPr.releaseDur <= 0.05, `releaseDur ${launchedPr.releaseDur} out of [0.03, 0.05]`);
  assert.ok(launchedPr.transitDur >= 0.10 && launchedPr.transitDur <= 0.25, `transitDur ${launchedPr.transitDur} out of [0.10, 0.25]`);
  assert.ok(impactHandoff && impactHandoff.baseR > 0, 'impact must pass morph handoff to openRift');
  assert.deepEqual(rigPhases.slice(0, 3), ['COMPRESSION', 'RELEASE', 'TRANSIT'], `expected COMPRESSION->RELEASE->TRANSIT, got ${rigPhases}`);
  assert.deepEqual(riftPhases.slice(0, 3), ['CONTACT', 'FORMATION', 'ACTIVE_ACCRETION'], `expected CONTACT->FORMATION->ACTIVE_ACCRETION, got ${riftPhases}`);
  assert.ok(minCompR < spec.projectileR * 0.75, `COMPRESSION must pinch core below 0.75*baseR (got ${minCompR.toFixed(2)})`);
  assert.ok(maxStretch >= 2.8, `RELEASE/TRANSIT must aggressively elongate core (maxStretch=${maxStretch.toFixed(2)})`);
  assert.ok(maxTaper >= 0.65, `TRANSIT must taper into asymmetric teardrop (maxTaper=${maxTaper.toFixed(2)})`);
  assert.ok(maxWake >= spec.projectileR * 5, `TRANSIT must emit swept spatial distortion wake (maxWake=${maxWake.toFixed(1)})`);
  assert.ok(sawWakeOnly, 'post-impact wake must linger briefly with uRiftProj.w === 0 while snapping shut');
  assert.ok(contactRxEnd > contactRxStart * 1.4 && minContactRy < spec.domeRy * 0.25, 'CONTACT must compress vertically and flare horizontally');
  assert.ok(formRyEnd > spec.domeRy * 0.80, `FORMATION must morph pancake up into full hemisphere (formRyEnd=${formRyEnd.toFixed(1)} vs ${spec.domeRy})`);
  assert.equal(craterStages, 1, `single rift must emit exactly 1 persistent crater (got ${craterStages})`);

  // 3) Single depth-proxy mesh per slot (duplicate additive rim mesh purged!)
  let projMeshCount = 0;
  projMgr.group.traverse(o => { if (o.isMesh) { projMeshCount++; assert.equal(o.name, 'disaster-alien-projectile'); } });
  assert.equal(projMeshCount, 2, 'only 2 morphed depth-proxy meshes (0 duplicate rim meshes)');

  // 4) Expired rift ledger.zones pruned cleanly & packRifts writes tight padded uQkRiftBox
  assert.equal(sim.ledger.zones.length, 1);
  sim.ledger.zones[0].until = sim.time - 1;
  vortex.step(dt);
  assert.equal(sim.ledger.zones.length, 0, 'expired rift outage ledger zone must be pruned');

  const rBuf = new Float32Array(16), rBox = new Float32Array(4);
  packRifts([{ ax: 100, az: -200, bx: 160, bz: -120, hw: 2, depth: 3, tA: 0, tB: 1, taper: true }], rBuf, rBox);
  assert.ok(rBox[0] < 100 && rBox[2] > 160 && rBox[1] < -200 && rBox[3] > -120 && rBox[2] - rBox[0] < 200, `tight padded uQkRiftBox expected (got ${rBox})`);

  // 5) Locked default alignment + dead-code removal & shader optimization invariants
  assert.equal(ALIEN_TUNING_DEFAULTS.lensStrength, 1.26);
  assert.equal(ALIEN_TUNING_DEFAULTS.lensRadiusMul, 4.30);
  assert.equal(ALIEN_TUNING_DEFAULTS.domeSoftness, 0.25);
  assert.equal(ALIEN_TUNING_DEFAULTS.blurStrength, 0.33);
  assert.equal(ALIEN_TUNING_DEFAULTS.blurSwirlMix, 0.15);
  assert.equal(ALIEN_TUNING_DEFAULTS.ringGlowMul, 1.05);
  assert.equal(ALIEN_TUNING_DEFAULTS.walkSpeedMul, 2.55);
  const pipeSrc = await readFile(new URL('../src/post/pipeline.js', import.meta.url), 'utf8');
  assert.ok(pipeSrc.includes('projTeardropEval'), 'GRADE must render asymmetric teardrop SDF');
  assert.ok(pipeSrc.includes('uRiftProjMorph'), 'GRADE must declare uRiftProjMorph uniform');
  assert.ok(pipeSrc.includes('uAlienOpt2: { value: new THREE.Vector4(4.8, 1.15, 1.05, 0.66) }'), 'pipeline ringGlowMul & fluidExtMul init must match ALIEN_TUNING_DEFAULTS');
  const crSrc = await readFile(new URL('../src/disaster/crater-shader.js', import.meta.url), 'utf8');
  assert.ok(crSrc.includes('uQkRiftBox') && crSrc.includes('uScorchBox') && crSrc.includes('gQkGapDone'), 'crater-shader must include AABB early-outs & cached rift gap');
  const mpSrc = await readFile(new URL('../src/disaster/multiphysics.js', import.meta.url), 'utf8');
  assert.ok(!mpSrc.includes('spawnHeavePlates') && !mpSrc.includes('crustPlates'), 'dead heave plates layer must remain purged');
  if (idleRiftProjectorMorph) assert.equal(idleRiftProjectorMorph().length, 2);

  projMgr.reset();
  vortex.reset();
  assert.equal(uRiftProj[0].w, 0);
  assert.equal(uRiftProjMorph[0].w, 0);
  resources.dispose?.();
});

test('v13 Emergence lightning eliminates flat stub cutoff, fades all ribbon ends, drapes disc per-vertex, and softens scorch Y cutoff', async () => {
  const { readFile } = await import('node:fs/promises');
  const EM = await import('../src/disaster/alien-emergence.js');
  const { EMERGENCE_LIGHTNING_LAYOUT: L, createEmergenceLightning } = EM;
  assert.equal(L.SLOTS, 3);
  assert.equal(L.NP, 64);

  const scene = new THREE.Scene();
  const scope = { trackGeometry: g => g, trackMaterial: m => m, trackCleanup: () => {} };
  const slope = (x, z) => 3 + 0.08 * x - 0.05 * z + Math.sin(x * 0.04) * 1.4;
  const ctx = { scene, getGroundY: slope, U: { uNight: { value: 0.2 } } };
  const em = createEmergenceLightning(ctx, scope);

  // Per-slot distinct disc geometry (simultaneous strikes must not overwrite sibling slopes).
  assert.notEqual(em.slots[0].disc.geometry, em.slots[1].disc.geometry, 'each slot must own an independent draped disc geometry');
  assert.notEqual(em.slots[1].disc.geometry, em.slots[2].disc.geometry);

  const boltA = { x: 100, y: 0, z: -40, intensity: 1.2, seed: 4242, primary: true, returnStrokes: 3, H: 450 };
  const boltB = { x: -200, y: 0, z: 120, intensity: 0.9, seed: 9001, primary: false, returnStrokes: 1, H: 450 };
  em.triggerStrike(boltA, slope);
  em.triggerStrike(boltB, () => 1.5);

  // Kind 0 landing vertex stays anchored on exact groundAt.
  const s0 = em.slots[0];
  const gyA = slope(boltA.x, boltA.z);
  assert.ok(Math.abs(s0.A.pos[L.NP * 6 + 1] - gyA) < 1e-4, `kind 0 lands on gy (${s0.A.pos[L.NP * 6 + 1]} vs ${gyA})`);

  // Disc vertices track sloped terrain within 1e-3 m while staying offset +0.65 m above center.
  const dp = s0.discPos;
  const discR = s0.disc.scale.x;
  let maxErr = 0, yMin = Infinity, yMax = -Infinity;
  for (let i = 0; i < dp.count; i++) {
    const lx = dp.getX(i), lz = dp.getZ(i);
    const wy = s0.disc.position.y + dp.getY(i);
    const expected = slope(boltA.x + lx * discR, boltA.z + lz * discR) + 0.65;
    maxErr = Math.max(maxErr, Math.abs(wy - expected));
    yMin = Math.min(yMin, dp.getY(i));
    yMax = Math.max(yMax, dp.getY(i));
  }
  assert.ok(maxErr < 1e-3, `draped disc max terrain error ${maxErr}`);
  assert.ok(yMax - yMin > 25, `disc must span sloped elevation instead of staying flat (span=${(yMax - yMin).toFixed(2)})`);

  // Slot 1 flat strike remains flat (did not inherit or stomp slot 0).
  const dp1 = em.slots[1].discPos;
  let maxFlat = 0;
  for (let i = 0; i < dp1.count; i++) maxFlat = Math.max(maxFlat, Math.abs(dp1.getY(i)));
  assert.ok(maxFlat < 1e-5, `slot 1 flat disc should stay flat (max=${maxFlat})`);

  // Shader invariants: vLf/vKind/vU varyings, radial + gnd/top fade on kind 4, prev/next heave,
  // ground-aligned side on kind 3, edgeX & endpoint fades, position.xz disc UVs, soft scorch Y fade.
  const vs = s0.mesh.material.vertexShader;
  const fs = s0.mesh.material.fragmentShader;
  const dvs = s0.disc.material.vertexShader;
  assert.ok(vs.includes('varying float vLf;') && vs.includes('varying float vKind;') && vs.includes('varying float vU;'));
  assert.ok(vs.includes('prevW.y += boltHeave(prevW.xz)') && vs.includes('nextW.y += boltHeave(nextW.xz)'), 'boltHeave must update neighbor tangents');
  assert.ok(vs.includes('gSideW') && vs.includes('stubScale') && vs.includes('smoothstep(0.10, 0.42, rawSl)'));
  assert.ok(fs.includes('if (vKind > 3.5)') && fs.includes('gndFade') && fs.includes('topFade') && fs.includes('edgeX'));
  assert.ok(dvs.includes('vUv = position.xz;'), 'warped radial disc must read normalized position.xz for undistorted r');

  const crSrc = await readFile(new URL('../src/disaster/crater-shader.js', import.meta.url), 'utf8');
  assert.ok(crSrc.includes('float yFade = smoothstep(mt.x - 2.5, mt.x - 0.5, p.y) * smoothstep(mt.x + 3.8, mt.x + 0.8, p.y);'), 'scorchAlbedo must softly fade vertical bounds');
  em.reset();
});

test('v14 Dominant War-of-the-Worlds audio, continuous rift maelstrom, smooth rift SDF/ring, and bounded 3D fluid rebound', async () => {
  const { readFile } = await import('node:fs/promises');
  const RATE = 22050;
  const voices = [];
  const makeParam = v => ({ value: v, setValueAtTime(x) { this.value = x; }, setTargetAtTime(x) { this.value = x; }, cancelScheduledValues() {} });
  let lastGain = null;
  let lastSrc = null;
  const mockAc = {
    sampleRate: RATE, currentTime: 0,
    createBuffer(ch, len) {
      const data = new Float32Array(len);
      return { duration: len / RATE, length: len, getChannelData: () => data };
    },
    createBufferSource() {
      const s = { buffer: null, loop: false, loopStart: 0, playbackRate: makeParam(1), connect() {}, disconnect() {}, start() {}, stop() {}, onended: null };
      lastSrc = s;
      return s;
    },
    createGain() {
      const g = { gain: makeParam(1), context: mockAc, connect() {}, disconnect() {} };
      lastGain = g;
      return g;
    },
  };
  const frame = { camX: 0, earY: 120, camZ: 0, rightX: 1, rightZ: 0, fwdX: 0, fwdZ: -1, zNorm: 0 };
  const mockMix = {
    context: mockAc,
    frame,
    state: { wetK: 0, canyonH: 30, nightK: 0 },
    createVoice(hero, forceHrtf) {
      const panner = { panningModel: 'equalpower' };
      const rec = { hero: !!hero, forceHrtf: !!forceHrtf, panner, lastLpf: 0, lastWet: 0, gainNode: null, src: null };
      voices.push(rec);
      return {
        input: { context: mockAc }, panner,
        update(_pr, _g, lpf, wet) { rec.lastLpf = lpf; rec.lastWet = wet; rec.gainNode = lastGain; rec.src = lastSrc; },
        dispose() {},
      };
    },
  };
  const checkFinite = (pcm, label) => {
    let pk = 0;
    for (let i = 0; i < pcm.length; i++) {
      assert.ok(Number.isFinite(pcm[i]), `${label} sample ${i} must be finite`);
      const a = Math.abs(pcm[i]);
      if (a > pk) pk = a;
    }
    return pk;
  };
  const rmsRange = (pcm, t0, t1) => {
    const a = Math.max(0, Math.floor(t0 * RATE)), b = Math.min(pcm.length, Math.floor(t1 * RATE));
    let sum = 0;
    for (let i = a; i < b; i++) sum += pcm[i] * pcm[i];
    return Math.sqrt(sum / Math.max(1, b - a));
  };

  // 1) Long-range zoomed-out horn (8 km away, zNorm = 0), capped travel delay <= 0.35 s, >= 7 s buffer, no duck latch
  const aSim = { time: 0 };
  const audio = createAlienAudio({ audio: { spatialMix: mockMix } }, aSim);
  audio.horn({ pelvis: { x: 8000, y: 200, z: 0 }, scaleK: 11.84, seed: 42 });
  assert.ok(audio.duck() >= 0.85, `horn must strongly duck city ambience (got ${audio.duck().toFixed(3)})`);
  aSim.time = 0.45;
  audio.step(true);
  assert.equal(voices.length, 1, 'horn at 8 km must spawn promptly with capped travel delay');
  const hornV = voices[0];
  assert.equal(hornV.hero, true);
  assert.equal(hornV.forceHrtf, true);
  assert.equal(hornV.panner.panningModel, 'HRTF');
  assert.ok(hornV.src.buffer.duration >= 7.0, `horn buffer must be >= 7 s (got ${hornV.src.buffer.duration})`);
  assert.ok(hornV.gainNode.gain.value > 0.05, `horn must remain clearly audible at 8 km zoomed out (gain=${hornV.gainNode.gain.value.toFixed(4)})`);
  assert.ok(hornV.lastWet >= 0.24, `horn must carry urban-canyon reverb (wet=${hornV.lastWet.toFixed(3)})`);
  const hornPcm = hornV.src.buffer.getChannelData(0);
  const hornPeak = checkFinite(hornPcm, 'alien_horn');
  assert.ok(Math.abs(hornPeak - 0.26) < 0.005, `horn normalized peak ~0.26 (got ${hornPeak.toFixed(4)})`);
  assert.ok(rmsRange(hornPcm, 3.6, 5.2) > 0.004, 'horn must preserve sustained urban-canyon echo tail');

  // Verify repeated gait() updates never latch horn's 0.88 duck forever
  const gaitState = { pelvis: { x: 180, y: 120, z: 0 }, scaleK: 5.26, seed: 7, emergeK: 1, speed: 14, loadShift: 0.5, chargeK: 0, gaitPhase: 0, spec: ALIEN_PROFILES.colossus };
  for (let i = 1; i <= 38; i++) {
    aSim.time = 0.45 + i * 0.2;
    audio.gait('u1', gaitState);
    audio.step(false);
  }
  const settledDuck = audio.duck();
  assert.ok(settledDuck >= 0.20 && settledDuck <= 0.42, `duck must hand off smoothly from horn 0.88 to gait bed (got ${settledDuck.toFixed(3)})`);
  const gaitV = voices[1];
  assert.ok(gaitV.hero && gaitV.forceHrtf && gaitV.panner.panningModel === 'HRTF');
  checkFinite(gaitV.src.buffer.getChannelData(0), 'gait_drone');

  // 2) Leg lift & foot impact
  frame.zNorm = 1;
  audio.legLift('u1', 0, 120, 0, 0, 5.26);
  audio.footContact({ x: 120, y: 0, z: 0, loadK: 0.85, scaleK: 5.26, leg: 0, seed: 7, time: aSim.time, crushed: [] });
  assert.ok(audio.duck() >= 0.50, `heavy stomp must duck city ambient >= 0.50 (got ${audio.duck().toFixed(3)})`);
  aSim.time += 0.65;
  audio.step(false);
  assert.ok(voices.length >= 4);
  for (let i = 2; i < voices.length; i++) {
    assert.ok(voices[i].hero && voices[i].forceHrtf && voices[i].panner.panningModel === 'HRTF');
    checkFinite(voices[i].src.buffer.getChannelData(0), `voice_${i}`);
  }

  // 3) Continuous dark rift_maelstrom (no cheesy 3-cycle cutoff pumping) & vacuum-gulp rift_collapse
  audio.riftOpen(9, 40, 0, 0, 1.0, 58);
  aSim.time += 0.05;
  audio.step(false);
  audio.riftUpdate(9, 1.0, 58, 'ACTIVE_ACCRETION', 0);
  audio.step(true);
  const maelV = voices[voices.length - 1];
  assert.ok(Math.abs(maelV.src.buffer.duration - 5.0) < 0.01, `rift_maelstrom must be 5.0 s (got ${maelV.src.buffer.duration})`);
  assert.ok(maelV.lastLpf <= 7000, `open rift LPF must stay dark/cavernous (got ${maelV.lastLpf.toFixed(0)} Hz)`);
  const maelPcm = maelV.src.buffer.getChannelData(0);
  checkFinite(maelPcm, 'rift_maelstrom');
  let minRms = Infinity, maxRms = 0;
  for (let w = 1; w < 39; w++) {
    const r = rmsRange(maelPcm, w * 0.125, (w + 1) * 0.125);
    if (r < minRms) minRms = r;
    if (r > maxRms) maxRms = r;
  }
  assert.ok(minRms / maxRms >= 0.45, `rift_maelstrom must be continuous without sharp cutoff pumping (min/max=${(minRms / maxRms).toFixed(3)})`);

  audio.riftCollapse(9, 40, 0, 0, 1.0);
  aSim.time += 0.05;
  audio.step(false);
  const colV = voices[voices.length - 1];
  assert.ok(Math.abs(colV.src.buffer.duration - 3.4) < 0.01, `rift_collapse must be 3.4 s (got ${colV.src.buffer.duration})`);
  const colPcm = colV.src.buffer.getChannelData(0);
  checkFinite(colPcm, 'rift_collapse');
  const chokeRms = rmsRange(colPcm, 0.16, 0.22);
  const gulpRms = rmsRange(colPcm, 0.275, 0.305);
  const boomRms = rmsRange(colPcm, 0.34, 0.65);
  assert.ok(gulpRms < chokeRms * 0.35 && gulpRms < boomRms * 0.35,
    `rift_collapse must have eerie dead-vacuum dip between choke and rebound boom (choke=${chokeRms.toFixed(4)}, gulp=${gulpRms.toFixed(4)}, boom=${boomRms.toFixed(4)})`);
  audio.reset();

  // 4) Tripod fires onHorn repeatedly with >= 16 s cooldown during roaming/attacking (not once-only)
  const hornTimes = [];
  const rig = createTripodEntity({ ...ALIEN_PROFILES.colossus, lifeLimit: 180, lifetime: 180 }, { x: 0, y: 0, z: 0 }, 31337, 0, {
    groundAt: () => 0, queryBuildings: () => [], inside: () => true, isRiftVoid: () => false,
    onHorn: st => hornTimes.push(st.age),
  });
  for (let i = 0; i < 60 * 95 && hornTimes.length < 3; i++) rig.step(1 / 60);
  assert.ok(hornTimes.length >= 2, `tripod must sound horn again after awakening while roaming/attacking (got ${hornTimes.length})`);
  for (let i = 1; i < hornTimes.length; i++) {
    assert.ok(hornTimes[i] - hornTimes[i - 1] >= 15.9, `consecutive horns must obey 16 s cooldown (${hornTimes[i - 1].toFixed(2)} -> ${hornTimes[i].toFixed(2)})`);
  }

  // 5) Rift SDF/ring clipping, locked defaults & bounded 3D fluid rebound invariants
  const pipeSrc = await readFile(new URL('../src/post/pipeline.js', import.meta.url), 'utf8');
  const crSrc = await readFile(new URL('../src/disaster/crater-shader.js', import.meta.url), 'utf8');
  const vxSrc = await readFile(new URL('../src/disaster/alien-vortex.js', import.meta.url), 'utf8');
  const mfSrc = await readFile(new URL('../src/disaster/meteor-field.js', import.meta.url), 'utf8');
  const pmfSrc = await readFile(new URL('../src/post/meteor-field.js', import.meta.url), 'utf8');
  assert.ok(pipeSrc.includes('smoothstep(0.03, 0.26, rr2) * smoothstep(0.0, 0.16, yn)'));
  assert.ok(crSrc.includes('smoothstep(0.03, 0.26, rr2) * smoothstep(0.0, 0.16, yn)'));
  assert.ok(vxSrc.includes('smooth((rr2 - 0.03) / 0.23) * smooth(yn / 0.16)'));
  assert.ok(pipeSrc.includes('vec3 renderRiftGroundRing(vec3 hdrIn, vec3 surface, vec4 surfN, vec3 rayOrig, vec3 rayDir, float camD)'));
  assert.ok(pipeSrc.includes('if (rhoNorm < 0.96 || rhoNorm > rOutNorm * 1.18) continue;'));
  assert.ok(pipeSrc.includes('float combHalo = max(photonHalo, collarHalo);') && pipeSrc.includes('sEdge = -min(ndv * 0.42, baseMargin);'));
  assert.ok(pipeSrc.includes('float _relJump = max(length(_dSx), length(_dSy)) / max(0.4, _mPx * 1.45);'));
  assert.ok(pipeSrc.includes('riftDomeEval(p + vec3(eps, 0.0, 0.0), Rx, Ry, Rz, dimple, rw, rm) - riftDomeEval(p - vec3(eps, 0.0, 0.0)'));
  assert.ok(pipeSrc.includes('for (int s = 1; s <= 16; s++)') && pipeSrc.includes('float tBaseLim = hasPlane ? tPlane : tFar;'));
  assert.ok(crSrc.includes('if (p.y < vd.y - 0.15) continue;') && crSrc.includes('< -0.085) return true;'));
  assert.ok(mfSrc.includes('145. * rRamp * env') && mfSrc.includes('(32. + 115. * rimLift) * env'));
  assert.ok(!mfSrc.includes('1.0 - 0.68 * relK') && mfSrc.includes('sim.time > f.rebound.t0 + 4.0'));
  assert.ok(mfSrc.includes('clamp(v, vec3(-185.), vec3(185.))') && !mfSrc.includes('float alienReboundP('));
  assert.ok(pmfSrc.includes('max(uAlienOpt2.w, 0.54)') && pmfSrc.includes('smoothstep(0.0, 0.14, alienWhiten)'));
  assert.equal(ALIEN_TUNING_DEFAULTS.relaxLife, 40.0);
  assert.equal(ALIEN_TUNING_DEFAULTS.lensStrength, 1.26);
  assert.equal(ALIEN_TUNING_DEFAULTS.lensRadiusMul, 4.30);
  assert.equal(ALIEN_TUNING_DEFAULTS.domeSoftness, 0.25);
  assert.equal(ALIEN_TUNING_DEFAULTS.blurStrength, 0.33);
  assert.equal(ALIEN_TUNING_DEFAULTS.blurSwirlMix, 0.15);
  assert.equal(ALIEN_TUNING_DEFAULTS.ringGlowMul, 1.05);
  assert.equal(ALIEN_TUNING_DEFAULTS.walkSpeedMul, 2.55);

  // 6) Rift groundY stays anchored to undeformed street elevation (never sinks into its own carved crater)
  const gRes = createResourceRegistry();
  let carvedY = 0;
  const gCtx = {
    resources: gRes, scene: new THREE.Scene(), CFG: { mobileLite: false }, U: {},
    terrain: { getBaseY: () => 1.5, crater() { carvedY = -34; } },
    getGroundY: () => carvedY,
    analyticalPicker: { setSupportedHeight() {}, buildingsInBox: () => [] },
    inRing: () => false, waterSurfaces: [], fountainBasins: [],
  };
  const gSim = createSimulation(gCtx);
  gSim.effects = { startAlienFluid() {}, syncAlienFluid() {}, reboundAlienFluid() {}, stopAlienFluid() {} };
  const gVortex = createAlienVortex(gCtx, gSim, gRes.createScope('v14-groundy'));
  gVortex.openRift(ALIEN_PROFILES.titan, 0, -34, 0, 999, null);
  carvedY = -34;
  for (let i = 0; i < 60; i++) { gSim.time += 1 / 60; gVortex.step(1 / 60); }
  assert.ok(Math.abs(gVortex.rifts[0].groundY - 1.5) < 1e-4, `rift groundY must stay at undeformed 1.5 m, not sink to carved ${gVortex.rifts[0].groundY}`);
  gRes.dispose?.();
});

test('v15 Defaults, Terrifying Audio, 1B Obsidian Legs, 2B Tiered Suction & getX Guard, 3B Ragdoll Death, 4B Expanding Smoke', async () => {
  const { readFile } = await import('node:fs/promises');
  resetAlienTuning();

  // 1) Locked v15 optical defaults + preserved v14 invariants
  assert.equal(ALIEN_TUNING_DEFAULTS.lensStrength, 1.26);
  assert.equal(ALIEN_TUNING_DEFAULTS.lensRadiusMul, 4.30);
  assert.equal(ALIEN_TUNING_DEFAULTS.domeSoftness, 0.25);
  assert.equal(ALIEN_TUNING_DEFAULTS.blurStrength, 0.33);
  assert.equal(ALIEN_TUNING_DEFAULTS.blurSwirlMix, 0.15);
  assert.equal(ALIEN_TUNING_DEFAULTS.relaxLife, 40.0);
  assert.equal(ALIEN_TUNING_DEFAULTS.pullGMul, 6.0);
  assert.equal(ALIEN_TUNING_DEFAULTS.activeSwirl, 0.82);
  assert.equal(ALIEN_TUNING_DEFAULTS.maxInfallSpeed, 390);
  assert.equal(ALIEN_TUNING_DEFAULTS.reboundStrength, 4.40);
  assert.equal(ALIEN_TUNING_DEFAULTS.blurMaxPx, 72);
  assert.equal(ALIEN_TUNING_DEFAULTS.terminalDur, 0.24);
  assert.equal(ALIEN_TUNING_DEFAULTS.reboundRadiusMul, 3.2);
  assert.equal(ALIEN_TUNING_DEFAULTS.reboundFrontSpeed, 3.5);
  assert.equal(ALIEN_TUNING_DEFAULTS.reboundFrontSpan, 2);
  assert.equal(ALIEN_TUNING_DEFAULTS.reboundHollow, 1);
  assert.equal(ALIEN_TUNING_DEFAULTS.reboundDivRelax, 0.16);
  assert.equal(ALIEN_TUNING_DEFAULTS.reboundBuoyancy, 0.06);
  assert.equal(ALIEN_TUNING_DEFAULTS.reboundWindDrift, 0.85);
  assert.equal(ALIEN_TUNING_DEFAULTS.reboundOpacity, 0.4);
  assert.equal(ALIEN_TUNING_DEFAULTS.reboundScour, 0.18);
  assert.equal(ALIEN_TUNING_DEFAULTS.fluidExtMul, 0.66);
  assert.equal(ALIEN_TUNING_DEFAULTS.reboundFadeErosion, 0.56);
  assert.equal(ALIEN_TUNING_DEFAULTS.walkSpeedMul, 2.55);
  assert.equal(ALIEN_TUNING_DEFAULTS.ringGlowMul, 1.05);
  assert.equal(ALIEN_TUNING_DEFAULTS.footSmokeGain, 0.92);
  assert.equal(ALIEN_TUNING_DEFAULTS.footSmokeRadius, 0.92);
  assert.equal(ALIEN_TUNING_DEFAULTS.footSmokeLife, 0.95);
  const pipeSrc = await readFile(new URL('../src/post/pipeline.js', import.meta.url), 'utf8');
  assert.ok(pipeSrc.includes('uAlienOpt: { value: new THREE.Vector4(1.26, 4.30, 0.33, 72.0) }'));
  assert.ok(pipeSrc.includes('uAlienOpt3: { value: new THREE.Vector4(0.70, 0.15, 0.68, 1.0) }'));
  assert.equal(setAlienTuning('global', 'relaxLife', 110), true);
  assert.equal(ALIEN_TUNING.relaxLife, 110);
  resetAlienTuning();

  // 2) Terrifying alien_horn & phase-integrated alien_death_groan PCM invariants (finite, normalized, non-zero tail)
  const voices = [];
  const RATE = 22050;
  const makeParam = v => ({ value: v, setValueAtTime(x) { this.value = x; }, setTargetAtTime(x) { this.value = x; }, cancelScheduledValues() {} });
  let lastSrc = null;
  const mockAc = {
    sampleRate: RATE, currentTime: 0,
    createBuffer: (_ch, len) => {
      const data = new Float32Array(len);
      return { duration: len / RATE, length: len, getChannelData: () => data };
    },
    createBufferSource: () => {
      const s = { buffer: null, loop: false, loopStart: 0, playbackRate: makeParam(1), connect() {}, disconnect() {}, start() {}, stop() {}, onended: null };
      lastSrc = s;
      return s;
    },
    createGain: () => ({ gain: makeParam(1), context: mockAc, connect() {}, disconnect() {} }),
  };
  const mockMix = {
    context: mockAc,
    frame: { camX: 0, earY: 10, camZ: 0, rightX: 1, rightZ: 0, fwdX: 0, fwdZ: -1, zNorm: 1 },
    state: { wetK: 0, canyonH: 30, nightK: 0 },
    createVoice(hero, forceHrtf) {
      const panner = { panningModel: 'equalpower' };
      const rec = { hero: !!hero, forceHrtf: !!forceHrtf, panner, src: null };
      voices.push(rec);
      return { input: { context: mockAc }, panner, update() { if (!rec.src) rec.src = lastSrc; }, dispose() {} };
    },
  };
  const aSim = { time: 0 };
  const audio = createAlienAudio({ audio: { spatialMix: mockMix } }, aSim);
  audio.horn({ pelvis: { x: 100, y: 120, z: 0 }, scaleK: 5.26, seed: 11 });
  audio.death('start', 100, 0, 0, 5.26);
  audio.death('part', 120, 0, 0, 5.26);
  for (let k = 0; k < 4; k++) {
    aSim.time += 0.15;
    audio.step(true);
  }
  assert.ok(voices.length >= 3, `expected horn + groan + part crash voices (got ${voices.length})`);
  const durs = voices.map(v => +(v.src?.buffer?.duration || 0).toFixed(2));
  assert.ok(durs.includes(7.6) && durs.includes(4.8) && durs.includes(3.6), `expected 7.6 s horn, 4.8 s groan, 3.6 s crash (got ${durs.join(',')})`);
  for (const v of voices) {
    assert.equal(v.forceHrtf, true);
    assert.equal(v.panner.panningModel, 'HRTF');
    const pcm = v.src.buffer.getChannelData(0);
    for (let i = 0; i < pcm.length; i += 97) assert.ok(Number.isFinite(pcm[i]));
  }
  const audioSrc = await readFile(new URL('../src/disaster/alien-audio.js', import.meta.url), 'utf8');
  assert.ok(audioSrc.includes('Gerzon phase-distortion'), 'v15 horn must use organic phase-distortion brass synthesis');
  audio.reset();

  // 3) 1B Coated obsidian-armor legs (rings 72 / segs 20, synced collar freq 10.0, fwidth AA, clearcoat, v15 cache key)
  const legSrc = await readFile(new URL('../src/disaster/tripod-mesh.js', import.meta.url), 'utf8');
  assert.ok(legSrc.includes('const rings = 72;') && legSrc.includes('const segs = 20;'));
  assert.ok(legSrc.includes("'disaster-tripod-leg-v19'") && legSrc.includes("'disaster-tripod-leg-depth-v19'"));
  assert.ok(legSrc.includes('_evalLegArmor') && legSrc.includes('fwidth(t)') && legSrc.includes('metalnessmap_fragment') && legSrc.includes('normal_fragment_maps'));
  assert.ok(!legSrc.includes('_fineRib') && !legSrc.includes('vLegT * 11.0'), 'sub-Nyquist vertex rib & mismatched 11.0 collar freq must stay removed');
  assert.ok(legSrc.includes('color: 0x11131a, roughness: 0.14, metalness: 0.86'), 'spear tip must be darkened to obsidian-chrome');

  // 4) 2B null-array CPU-dropped getX guard (both uncached and after cache population!)
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(new Float32Array([0, 0, 0, 20, 0, 0, 0, 30, 0]), 3);
  const metaAttr = new THREE.BufferAttribute(new Float32Array([5, 0, 0, 0, 5, 0, 0, 0, 5, 0, 0, 0]), 4);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('aMeta', metaAttr);
  const subOk = buildSubdividedOwnerGeometry(geo, 5, 6.0, 200);
  assert.ok(subOk && subOk.attributes.position.count > 3, 'sparse triangle should subdivide while CPU arrays exist');
  subOk.dispose();
  posAttr.array = null;
  const subEvicted = buildSubdividedOwnerGeometry(geo, 5, 6.0, 200);
  assert.equal(subEvicted, null, 'buildSubdividedOwnerGeometry must safely return null when CPU array is dropped');
  geo.dispose();

  // 5) 2B DISASTER_GHOST guards, hasCandidates export, RIFT_BODIES eviction, tree GPU uproot, vehicle implode/pitch, NPC _inVoidPull, debris limits
  const crSrc = await readFile(new URL('../src/disaster/crater-shader.js', import.meta.url), 'utf8');
  assert.ok(crSrc.includes('SEISMIC_VERT') && crSrc.includes('vQkAbove = 1e4;'));
  assert.ok(crSrc.includes('#if !defined(CRATER_AIRBORNE) && !defined(DISASTER_GHOST)'));
  assert.ok(crSrc.includes('smoothstep(0.18, 1.2, max(0.0, vw.y - _baseY))'));
  const colRes = createResourceRegistry();
  const colCtx = { resources: colRes, scene: new THREE.Scene(), CFG: { mobileLite: false }, getGroundY: () => 0, analyticalPicker: { setSupportedHeight() {} } };
  const colSim = createSimulation(colCtx);
  const cols = createCollapses(colCtx, colSim);
  assert.equal(typeof cols.hasCandidates, 'function', 'createCollapses must forward hasCandidates');
  colRes.dispose?.();
  const colSrc = await readFile(new URL('../src/disaster/collapse-view.js', import.meta.url), 'utf8');
  assert.ok(!colSrc.includes('if (event?.implode) { dropped++; return null; }') && colSrc.includes('isBodySeen'));
  const twSrc = await readFile(new URL('../src/world/vegetation/tree-wind.js', import.meta.url), 'utf8');
  assert.ok(twSrc.includes('aTreePulse.w <= -5000.0') && twSrc.includes('TREE_VOID_PULL'));
  const vxSrc = await readFile(new URL('../src/disaster/alien-vortex.js', import.meta.url), 'utf8');
  assert.ok(vxSrc.includes("mode: 'gravity_inward',\n      implode: true,"));
  const mobSrc = await readFile(new URL('../src/disaster/mobility.js', import.meta.url), 'utf8');
  assert.ok(mobSrc.includes('promoteVehicleToRapier') && mobSrc.includes('p._inVoidPull = true') && mobSrc.includes('Math.max(Rx * 2.8, pullR * 0.95)'));
  const pedSrc = await readFile(new URL('../src/sim/trains-peds-life.js', import.meta.url), 'utf8');
  assert.ok(pedSrc.includes('if (p._inVoidPull)') && pedSrc.includes('p._absorbedByVoid || p._inVoidPull'));
  const debRes = createResourceRegistry();
  const debCtx = { resources: debRes, scene: new THREE.Scene(), CFG: { mobileLite: false }, getGroundY: () => 0, analyticalPicker: { setSupportedHeight() {} } };
  const debSim = createSimulation(debCtx);
  const deb = await createDebris(debCtx, debSim, { lazyPhysics: true });
  assert.equal(deb.stats().rigidLimit, 96);
  assert.equal(deb.stats().activeLimit, 640);
  assert.equal(deb.stats().poseReserve, 128);
  for (let i = 0; i < 640; i++) deb.spawn({ x: i * 0.5, y: 5, z: 0, sx: 0.4, sy: 0.4, sz: 0.4, vx: 0, vy: 5, vz: 0, color: 0x666666, material: 'rock', seed: i + 1 });
  const poseFn = () => {};
  poseFn.hide = () => {};
  const propOk = deb.spawn({ x: 10, y: 4, z: 10, sx: 1, sy: 2, sz: 1, vx: 2, vy: 6, vz: 0, color: 0x888888, material: 'metal', seed: 9999, pose: poseFn });
  assert.equal(propOk, true, 'reserved pose slice must let streamed props spawn even when generic rubble is saturated');
  deb.dispose();
  debRes.dispose?.();

  // 6) 5-stage progressive motor-failure & rigid articulation toppling + sequential impacts + strict L1/L2/L3 length-lock
  const parts = [];
  let mainImpact = 0, settledCount = 0;
  const dRig = createTripodEntity({ ...ALIEN_PROFILES.colossus, lifetime: 32, lifeLimit: 32 }, { x: 0, y: 0, z: 0 }, 707, 0, {
    groundAt: () => 0, queryBuildings: () => [], inside: () => true, isRiftVoid: () => false,
    onDeathPartImpact: (_st, imp) => parts.push(imp.part),
    onDeathImpact: () => { mainImpact++; },
    onDeathSettled: () => { settledCount++; },
  });
  for (let t = 0; t < 4800 && !dRig.state.dead; t++) dRig.step(1 / 60);
  assert.equal(dRig.state.dead, true, 'Colossus must complete 5-stage rigid death sequence within 80 s budget');
  assert.deepEqual(dRig.state.deathStagesSeen, [...DEATH_STAGES]);
  assert.equal(mainImpact, 1, 'onDeathImpact must fire once on helmet slam');
  assert.equal(settledCount, 1, 'onDeathSettled must fire once on DEAD');
  assert.ok(parts.includes('knee') && parts.includes('pelvis') && parts.includes('helmet') && parts.includes('pods') && parts.includes('upper_leg'),
    `expected sequential death part impacts (got ${parts.join(',')})`);
  const [L1, L2, L3] = dRig.state.legLens;
  for (let i = 0; i < 3; i++) {
    const { j0, j1, j2, j3 } = dRig.state.legs[i].joints;
    const d01 = Math.hypot(j1.x - j0.x, j1.y - j0.y, j1.z - j0.z);
    const d12 = Math.hypot(j2.x - j1.x, j2.y - j1.y, j2.z - j1.z);
    const d23 = Math.hypot(j3.x - j2.x, j3.y - j2.y, j3.z - j2.z);
    assert.ok(Math.abs(d01 - L1) < 1.0 && Math.abs(d12 - L2) < 1.0 && Math.abs(d23 - L3) < 1.0,
      `dead leg ${i} must preserve exact L1/L2/L3 lengths (got ${d01.toFixed(1)}/${d12.toFixed(1)}/${d23.toFixed(1)} vs ${L1.toFixed(1)}/${L2.toFixed(1)}/${L3.toFixed(1)})`);
  }

  // 7) 4B 4 desktop slots, rolling voxel shift, aftermath protection, propagating blast front, widened Titan box
  assert.equal(METEOR_FIELDS, 4);
  assert.equal(volumeLayout(false).slots, 4);
  assert.equal(volumeLayout(true).slots, 1);
  assert.equal(alienRingsAt().front, null, 'active alienRingsAt must keep front === null before pinch-off');
  const tPlan = alienVolumePlan({ x: 0, z: 0, targetRx: ALIEN_PROFILES.titan.domeRx, targetRy: ALIEN_PROFILES.titan.domeRy, spec: ALIEN_PROFILES.titan });
  assert.ok(tPlan.L >= 700 && tPlan.L <= 740 && tPlan.H <= 176, `Titan volume box must stay compact for sharp voxels (got L=${tPlan.L}, H=${tPlan.H})`);
  const rbSample = { refRx: ALIEN_PROFILES.titan.domeRx || 108, strength: 4.40, radiusMul: 4.2 };
  const f0 = alienReboundFront(rbSample, 0.01);
  const f1 = alienReboundFront(rbSample, 0.45);
  const f2 = alienReboundFront(rbSample, 1.75);
  const fEnd = alienReboundFront(rbSample, 2.5);
  assert.ok(f0.active && f1.active && f2.active && !fEnd.active, 'propagating blast front must burst snappily then hand off to wind drift');
  assert.ok(f1.rFront > f0.rFront + 60 && f2.rFront > f1.rFront + 20 && f2.rFront <= 325,
    `Titan blast front must sweep compactly & fast (${f0.rFront.toFixed(0)} -> ${f1.rFront.toFixed(0)} -> ${f2.rFront.toFixed(0)} m)`);
  assert.ok(f2.thinK < f0.thinK * 0.25, `blast front must dilute with mass-conservation thinning (ratio=${(f2.thinK / f0.thinK).toFixed(3)})`);
  const mfSrc = await readFile(new URL('../src/disaster/meteor-field.js', import.meta.url), 'utf8');
  assert.ok(mfSrc.includes('const SHIFT =') && mfSrc.includes('runShift(') && mfSrc.includes('uRbFront[MAXS]') && mfSrc.includes('isProtected'));
  const pmfSrc = await readFile(new URL('../src/post/meteor-field.js', import.meta.url), 'utf8');
  assert.ok(pmfSrc.includes('uMeteorVolBox[4]') && pmfSrc.includes('for (int i=0;i<4;++i)') && pmfSrc.includes('smoothstep(.34, .495'));
  const effSrc = await readFile(new URL('../src/disaster/effects.js', import.meta.url), 'utf8');
  assert.ok(effSrc.includes('function spawnResidualVent('));

  // 8) Anti-crackle walk/stomp audio + smooth non-grainy/lighter death smoke invariants
  assert.ok(pmfSrc.includes('float ditherK = info.y > .5 ? 0.0 : clamp(uMeteorMarch.x, 0., 1.);'), 'alien/stride raymarch must disable post-TAA white-noise dither');
  assert.ok(pmfSrc.includes('uAlienSmoke.z > .001 ? uAlienSmoke.z : 0.56') && pmfSrc.includes('uAlienSmoke.y > .001 ? uAlienSmoke.y : 0.44'), 'stride/death extinction must stay driven by live airy uniforms');
  assert.ok(pmfSrc.includes('float(METEOR_STEPS) * 2.15'), 'alien/stride raymarch must use dense steps without banding');
  assert.ok(mfSrc.includes('function applyStrideDomainUpdate(') && mfSrc.includes('function createStrideSlot(') && mfSrc.includes('function findStrideSlotFor('), 'stride slot creation, domain growth/shift, and aftermath isolation must be deduplicated into single shared helpers');
  const pipeSrc2 = await readFile(new URL('../src/post/pipeline.js', import.meta.url), 'utf8');
  assert.ok(pipeSrc2.includes('riftWarp *= _rB.x * _rB.y;'), 'lensing warp must fade cleanly at viewport border');
  const fcSrc = await readFile(new URL('../src/disaster/alien-foot-contact.js', import.meta.url), 'utf8');
  assert.ok(fcSrc.includes('if (!opts.silentFluid)') && fcSrc.includes('if (!opts.silentAudio)'));
  const aiSrc = await readFile(new URL('../src/disaster/alien-incursion.js', import.meta.url), 'utf8');
  assert.ok(aiSrc.includes('{ silentAudio: true, silentFluid: true }'), 'onDeathImpact must not triple-stack stomp audio or fluid wall-jets');
  assert.ok(!mfSrc.includes('MAX_SOURCES - 1 - (bi % 2)'), 'legacy bi % 2 fractureBurst overwrite bug must remain eliminated');
  assert.ok(mfSrc.includes('uRbCfg') && mfSrc.includes('canWindShift') && mfSrc.includes('vec3(-420.)'), 'hollow rebound, co-moving wind shift, and 420 m/s clamp must stay wired');
  assert.ok(pmfSrc.includes('uAlienSmoke') && pmfSrc.includes('uAlienSmoke2') && pmfSrc.includes('isDeath > .5'), 'unified death ash blend and erosive fade must stay wired');
  const devSrc = await readFile(new URL('../src/ui/meteor-dev.js', import.meta.url), 'utf8');
  assert.ok(devSrc.includes("jaksim.alienDev.v16") && devSrc.includes("'reboundHollow'") && devSrc.includes("'reboundWindDrift'") && devSrc.includes("'deathSmokeJetSpeed'"), '/dev panel must expose full fluid customization and bump storage to v16');
  const spPool = createStridePool();
  for (let i = 0; i < 8; i++) strideIngest(spPool, { x: i * 10, z: 0, padR: 8, loadK: 0.7, vy: -4, material: 'asphalt', seed: i + 1 }, 1 + i * 0.05, 0, 120, 6, 1 + i * 0.05);
  for (let j = 0; j < 3; j++) strideIngest(spPool, { x: 200 + j * 30, z: 50, padR: 18, loadK: 1.0, vy: -14, material: 'concrete', priority: true, aftermath: true, jetSpeedMul: 1.6, gainMul: 1.4, lifeSec: 6, seed: 90 + j }, 2.0, 0, 400, 8, 2.0);
  const spOut = Array.from({ length: 8 }, () => ({}));
  assert.equal(strideSourcesAt(spPool, 2.1, 0, 0, 0, spOut), 8);
  assert.ok(spOut[0].priority && spOut[1].priority && spOut[2].priority && spOut[0].x >= 200 && spOut[2].x >= 200, 'priority death wall-jets must claim slots 0..2 ahead of older footsteps');
  // Verify unified rigid-articulation death physics (zero settledPose snap, zero FABRIK/pullBack buckling, shared yxzUp & lockChainLengths)
  const rigSrc = await readFile(new URL('../src/disaster/tripod-rig.js', import.meta.url), 'utf8');
  assert.ok(rigSrc.includes('export function yxzUp(') && rigSrc.includes('export function lockChainLengths(') && rigSrc.includes('function snapshotDeathChains(') && rigSrc.includes('function selectDeathArchetype(') && !rigSrc.includes('state.settledPose') && !rigSrc.includes('pullBack('), 'death physics must use unified rigid-articulation toppling with shared yxzUp/lockChainLengths and zero FABRIK pullBack or settledPose snap');
  const auVoices = [];
  const auSim = { time: 1 };
  const mkParam = () => ({ value: 0, setValueAtTime() {}, setTargetAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} });
  const auAc = {
    currentTime: 0,
    createBuffer: (ch, len, sr) => {
      const d = new Float32Array(len);
      return { numberOfChannels: ch, length: len, sampleRate: sr, duration: len / sr, getChannelData: () => d };
    },
    createBufferSource: () => ({
      buffer: null, loop: false, loopStart: 0, playbackRate: mkParam(), onended: null,
      connect() {}, disconnect() {}, start() {}, stop() {},
    }),
    createGain: () => ({ context: auAc, gain: mkParam(), connect() {}, disconnect() {} }),
  };
  const auCtx = {
    audio: {
      spatialMix: {
        context: auAc,
        frame: { camX: 0, earY: 120, camZ: 0, rightX: 1, rightZ: 0, fwdX: 0, fwdZ: -1, zNorm: 1 },
        createVoice(hero, forceHrtf) {
          const rec = { hero, forceHrtf, panner: { panningModel: 'HRTF' }, disposed: false, input: {}, update() {}, dispose() { this.disposed = true; } };
          auVoices.push(rec);
          return rec;
        },
      },
    },
  };
  const au = createAlienAudio(auCtx, auSim);
  au.gait('u1', { pelvis: { x: 100, y: 120, z: 0 }, scaleK: 5.26, seed: 3, emergeK: 1, speed: 12, spec: ALIEN_PROFILES.colossus });
  au.footContact({ unitId: 'u1', leg: 0, x: 100, y: 0, z: 0, loadK: 0.9, scaleK: 5.26, seed: 3, time: 1, crushed: [{ id: 1 }] });
  // Same-leg bounce within 0.24 s must be debounced (no double-stomp crackle)
  auSim.time = 1.05;
  au.footContact({ unitId: 'u1', leg: 0, x: 100, y: 0, z: 0, loadK: 0.9, scaleK: 5.26, seed: 3, time: 1.05, crushed: [] });
  au.legLift('u1', 1, 120, 0, 0, 5.26);
  au.death('impact', 100, 0, 0, 5.26);
  auSim.time = 1.08;
  au.step(true);
  auSim.time = 1.55;
  au.step(true);
  // gait + debounced foot_impact + foot_crush + leg_lift + alien_death_crash = 5 (NOT 6)
  assert.equal(auVoices.length, 5, `same-leg stomp within 0.24 s must debounce (got ${auVoices.length} voices)`);
  // Faded removal must NOT synchronously dispose the route on the same tick (prevents hard click)
  au.removeUnit('u1');
  assert.equal(auVoices[0].disposed, false, 'releaseVoice with fadeSec > 0 must defer disconnect/dispose until fade completes');
  au.reset();
  assert.equal(auVoices[0].disposed, true, 'reset() must still synchronously dispose voices');
  // Verify smooth anti-crackle waveform slew rate on foot_impact (low max |dx| / peak, strong sub-bass RMS/peak)
  const pcmRecs = [];
  auCtx.audio.spatialMix.context.createBuffer = (ch, len, sr) => {
    const d = new Float32Array(len);
    pcmRecs.push(d);
    return { numberOfChannels: ch, length: len, sampleRate: sr, duration: len / sr, getChannelData: () => d };
  };
  auSim.time = 3.0;
  au.footContact({ unitId: 'u1', leg: 0, x: 80, y: 0, z: 0, loadK: 1.0, scaleK: 5.26, seed: 9, time: 3.0, crushed: [{ id: 1 }] });
  auSim.time = 3.45;
  au.step(false);
  const footPcm = pcmRecs.find(d => d.length === Math.floor(3.10 * 22050));
  const crushPcm = pcmRecs.find(d => d.length === Math.floor(2.50 * 22050));
  assert.ok(footPcm && crushPcm, 'foot_impact (3.10 s) and foot_crush (2.50 s) buffers must synthesize');
  for (const [label, buf, maxPk, maxSlew] of [['foot_impact', footPcm, 0.152, 0.28], ['foot_crush', crushPcm, 0.076, 0.30]]) {
    let pk = 0, slew = 0, sum2 = 0;
    for (let i = 0; i < buf.length; i++) {
      const v = buf[i];
      if (Math.abs(v) > pk) pk = Math.abs(v);
      sum2 += v * v;
      if (i > 0) {
        const dv = Math.abs(v - buf[i - 1]);
        if (dv > slew) slew = dv;
      }
    }
    const rms = Math.sqrt(sum2 / buf.length);
    assert.ok(pk <= maxPk, `${label} peak ${pk.toFixed(4)} must stay <= ${maxPk} to avoid heroBus limiter clipping`);
    assert.ok(slew / pk <= maxSlew, `${label} max sample slew/peak ${(slew / pk).toFixed(3)} must stay <= ${maxSlew} (no sharp crackle spikes)`);
    assert.ok(rms / pk >= 0.10, `${label} RMS/peak ${(rms / pk).toFixed(3)} must remain dense & punchy, not eaten by a noise spike`);
    assert.ok(Math.abs(buf[0]) < 1e-4 && Math.abs(buf[1]) < 5e-4, `${label} must start smoothly near zero`);
  }
  au.reset();
});

test('v17 Unified motor-control-loss death (zero snap), Rapier twin parity, multi-run sync, deduplication & compact Colossus rift', async () => {
  const { readFile } = await import('node:fs/promises');
  resetAlienTuning();

  // 1) Compact Colossus rift dimensions while preserving dome aspect ratio & hierarchy
  assert.equal(ALIEN_PROFILES.colossus.domeRx, 44);
  assert.equal(ALIEN_PROFILES.colossus.domeRy, 26);
  assert.equal(ALIEN_PROFILES.colossus.horizonR, 44);
  assert.equal(ALIEN_PROFILES.colossus.crater, 42);
  const colRatio = ALIEN_PROFILES.colossus.domeRy / ALIEN_PROFILES.colossus.domeRx;
  assert.ok(colRatio >= 0.54 && colRatio <= 0.64, `colossus ratio ${colRatio.toFixed(3)} out of [0.54, 0.64]`);
  assert.ok(ALIEN_PROFILES.colossus.domeRx < ALIEN_PROFILES.incursion.domeRx && ALIEN_PROFILES.incursion.domeRx < ALIEN_PROFILES.titan.domeRx);

  // 2) Shared math helpers: yxzUp exact parity with THREE.Euler YXZ & lockChainLengths ground-preserving exact lengths
  const upOut = { x: 0, y: 0, z: 0 };
  for (const [p, y, r] of [[0, 0, 0], [0.3, 1.2, -1.42], [-0.25, -2.7, 1.46], [0.18, Math.PI, -0.85], [-0.36, 0.7, 1.1]]) {
    yxzUp(p, y, r, upOut);
    const tv = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(p, y, r, 'YXZ'));
    assert.ok(Math.hypot(upOut.x - tv.x, upOut.y - tv.y, upOut.z - tv.z) < 1e-12, `yxzUp mismatch at (${p},${y},${r})`);
  }
  const j0 = { x: 0, y: 12, z: 0 }, j1 = { x: 40, y: -90, z: 10 }, j2 = { x: 80, y: -150, z: 20 }, j3 = { x: 110, y: -220, z: 30 };
  lockChainLengths(j0, j1, j2, j3, 64, 75, 40, 3, 2.5, 1.5);
  assert.ok(Math.abs(Math.hypot(j1.x - j0.x, j1.y - j0.y, j1.z - j0.z) - 64) < 1e-9);
  assert.ok(Math.abs(Math.hypot(j2.x - j1.x, j2.y - j1.y, j2.z - j1.z) - 75) < 1e-9);
  assert.ok(Math.abs(Math.hypot(j3.x - j2.x, j3.y - j2.y, j3.z - j2.z) - 40) < 1e-9);
  assert.ok(j1.y >= 3 - 1e-9 && j2.y >= 2.5 - 1e-9 && j3.y >= 1.5 - 1e-9);

  // 3) Zero-snap motor-control-loss death continuity (headless AND synced with real Rapier 0.21 twin!)
  const R = await import('@dimforge/rapier3d-compat');
  await R.init();
  const runDeathTrace = (withRapier, seed = 4040) => {
    const world = withRapier ? new R.World({ x: 0, y: -9.81, z: 0 }) : null;
    if (world) world.timestep = 1 / 60;
    const res = createResourceRegistry();
    const ctx = { resources: res, CFG: { mobileLite: false }, getGroundY: () => 0 };
    const sim = { time: 0, debris: { getPhysicsWorld: () => ({ R: withRapier ? R : null, world }) }, terrain: { heightAt: () => 0 } };
    const mp = withRapier ? createMultiphysics(ctx, sim) : null;
    let impactSnap = null, impactCount = 0;
    const parts = [];
    const rig = createTripodEntity({ ...ALIEN_PROFILES.colossus, lifetime: 36 }, { x: 0, y: 0, z: 0 }, seed, 0, {
      groundAt: () => 0, queryBuildings: () => [], inside: () => true, isRiftVoid: () => false,
      onDeathPartImpact: (_st, imp) => parts.push(imp.part),
      onDeathImpact: (st, imp) => {
        impactCount++;
        const u = yxzUp(st.pitch, st.yaw, st.roll, { x: 0, y: 0, z: 0 });
        impactSnap = { roll: st.roll, pitch: st.pitch, tilt: Math.acos(Math.max(-1, Math.min(1, u.y))), pelvisY: st.pelvis.y, headY: st.pelvis.y + u.y * 5.4 * st.scaleK, headFloor: 3.1 * st.scaleK, scaleK: st.scaleK, imp };
      },
    });
    let prev = null, maxDroll = 0, maxDpitch = 0, maxDyaw = 0, maxDpel = 0, maxDbz = 0;
    let staggerRollVelFlips = 0, prevRvSign = 0;
    for (let t = 0; t < 6000 && !rig.state.dead; t++) {
      rig.step(1 / 60);
      sim.time += 1 / 60;
      if (mp && !rig.state.dead) {
        mp.syncTripodColliders(1, rig.state);
        world.step();
      }
      const st = rig.state;
      if (st.phase === 'DYING' || (prev && prev.phase === 'DYING')) {
        if (prev) {
          maxDroll = Math.max(maxDroll, Math.abs(wrapAngle(st.roll - prev.roll)));
          maxDpitch = Math.max(maxDpitch, Math.abs(wrapAngle(st.pitch - prev.pitch)));
          maxDyaw = Math.max(maxDyaw, Math.abs(wrapAngle(st.yaw - prev.yaw)));
          maxDpel = Math.max(maxDpel, Math.hypot(st.pelvis.x - prev.pelvis.x, st.pelvis.y - prev.pelvis.y, st.pelvis.z - prev.pelvis.z));
          for (let i = 0; i < 3; i++) {
            const b = st.legs[i].bezier, pb = prev.bz[i];
            maxDbz = Math.max(maxDbz, Math.hypot(b.p1.x - pb[0], b.p1.y - pb[1], b.p1.z - pb[2]), Math.hypot(b.p2.x - pb[3], b.p2.y - pb[4], b.p2.z - pb[5]));
          }
        }
        if ((st.deathStage === 'MOTOR_DYSFUNCTION' || st.deathStage === 'FAILED_RECOVERY') && Math.abs(st.rollVel) > 0.08) {
          const s = Math.sign(st.rollVel);
          if (prevRvSign && s !== prevRvSign) staggerRollVelFlips++;
          prevRvSign = s;
        }
      }
      prev = {
        phase: st.phase, roll: st.roll, pitch: st.pitch, yaw: st.yaw,
        pelvis: { ...st.pelvis },
        bz: st.legs.map(L => [L.bezier.p1.x, L.bezier.p1.y, L.bezier.p1.z, L.bezier.p2.x, L.bezier.p2.y, L.bezier.p2.z]),
      };
    }
    if (mp) { mp.removeTripodColliders(1); assert.equal(mp.stats().legProxyUnits, 0); mp.dispose(); }
    res.dispose?.();
    if (world) world.free();
    return { st: rig.state, impactSnap, impactCount, parts, maxDroll, maxDpitch, maxDyaw, maxDpel, maxDbz, staggerRollVelFlips };
  };

  const headless = runDeathTrace(false, 4040);
  const rapierRun = runDeathTrace(true, 4040);
  for (const [label, run] of [['headless', headless], ['rapier', rapierRun]]) {
    assert.equal(run.st.dead, true, `${label}: must finish dying`);
    assert.deepEqual(run.st.deathStagesSeen, [...DEATH_STAGES]);
    assert.equal(run.impactCount, 1, `${label}: onDeathImpact must fire once`);
    assert.ok(run.impactSnap.tilt >= 1.26, `${label}: onDeathImpact must fire only when fallen (tilt=${run.impactSnap.tilt.toFixed(2)})`);
    assert.ok(run.impactSnap.headY <= run.impactSnap.headFloor + 1.2 * run.impactSnap.scaleK, `${label}: helmet must actually be at ground on impact (${run.impactSnap.headY.toFixed(1)} vs ${run.impactSnap.headFloor.toFixed(1)})`);
    assert.ok(run.maxDroll <= 0.045, `${label}: max |dRoll|/tick must stay smooth (got ${run.maxDroll.toFixed(4)})`);
    assert.ok(run.maxDpitch <= 0.040, `${label}: max |dPitch|/tick must stay smooth (got ${run.maxDpitch.toFixed(4)})`);
    assert.ok(run.maxDyaw <= 0.030, `${label}: max |dYaw|/tick must stay smooth (got ${run.maxDyaw.toFixed(4)})`);
    assert.ok(run.maxDpel <= 3.5, `${label}: max |dPelvis|/tick must stay smooth (got ${run.maxDpel.toFixed(2)} m)`);
    assert.ok(run.maxDbz <= 6.5, `${label}: max |dBezier|/tick must stay smooth across stage transitions (got ${run.maxDbz.toFixed(2)} m)`);
    assert.ok(run.st.metrics.maxSegLenErr < 0.01, `${label}: exact L1/L2/L3 preserved (got ${run.st.metrics.maxSegLenErr})`);
    assert.ok((run.st.metrics.maxDeathKneeErr || 0) < 1e-4 && (run.st.metrics.maxDeathHockErr || 0) < 1e-4, `${label}: knee/hock angles must stay strictly locked during collapse`);
    assert.ok(run.staggerRollVelFlips >= 2, `${label}: MOTOR_DYSFUNCTION/FAILED_RECOVERY must show sway reversals (flips=${run.staggerRollVelFlips})`);
    const hitDist = Math.hypot(run.st.pelvis.x - run.st.deathImpactPos.x, run.st.pelvis.z - run.st.deathImpactPos.z);
    assert.ok(hitDist <= 5.4 * run.st.scaleK + 2.5, `${label}: settled pelvis must not teleport away from impact (${hitDist.toFixed(1)} m)`);
    const maxDeadLegY = Math.max(...run.st.legs.flatMap(L => [L.joints.j1.y, L.joints.j2.y, L.joints.j3.y]));
    assert.ok(maxDeadLegY <= 22, `${label}: dead carcass legs must sprawl flat instead of arching high (maxDeadLegY=${maxDeadLegY.toFixed(1)} m)`);
  }
  assert.ok(Math.hypot(headless.st.pelvis.x - rapierRun.st.pelvis.x, headless.st.pelvis.z - rapierRun.st.pelvis.z) < 0.05,
    'headless & Rapier-synced death must stay coherent (no async-WASM race split-brain)');

  // 4) Repeated-run / multi-trigger sync, eviction priority (dead first), rift/lattice/uniform reset & world swap safety
  const mkGrade = () => ({
    uniforms: {
      uRift: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) },
      uRiftCount: { value: 0 },
      uRiftWave: { value: Array.from({ length: 2 }, () => new THREE.Vector4(9, 9, 9, 9)) },
      uRiftMeta: { value: Array.from({ length: 2 }, () => new THREE.Vector4(9, 9, 9, 9)) },
      uRiftProj: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) },
      uRiftProjMorph: { value: Array.from({ length: 4 }, () => new THREE.Vector4(1, 1, 0, 0)) },
      uRiftRebound: { value: Array.from({ length: 2 }, () => new THREE.Vector4(9, 9, 9, 9)) },
      uRiftReboundK: { value: Array.from({ length: 2 }, () => new THREE.Vector4(1, 0, 1, 0)) },
      uAirKeep: { value: Array.from({ length: 4 }, () => new THREE.Vector4(9, 9, 9, 9)) },
    },
  });
  let curWorld = new R.World({ x: 0, y: -9.81, z: 0 });
  curWorld.timestep = 1 / 60;
  const rRes = createResourceRegistry();
  const rScene = new THREE.Scene();
  const rCtx = { resources: rRes, scene: rScene, CFG: { mobileLite: false }, GRADE: mkGrade(), getGroundY: () => 0, analyticalPicker: { setSupportedHeight() {}, buildingsInBox: () => [] } };
  const rSim = createSimulation(rCtx);
  rSim.inside = () => true;
  rSim.clampInside = (x, z) => ({ x, z });
  rSim.install('debris', { getPhysicsWorld: () => ({ R, world: curWorld }), ensurePhysics: () => {}, step() {}, reset() {} });
  const rMp = createMultiphysics(rCtx, rSim);
  const rLat = createFractureLattice(rCtx, rSim);
  const rMpm = createGranularMPM(rCtx, rSim);
  rSim.install('multiphysics', rMp);
  rSim.install('lattice', rLat);
  rSim.install('granular', rMpm);
  const rAlien = createAlienIncursion(rCtx, rSim);
  rSim.install('alien', rAlien);

  // Confirm heroSlabs ballistic fallback never throws ReferenceError (attrOn/clipOn bug fixed)
  rMp.spawnEmergenceSlabs(0, 0, 0, 32, 77);
  rMp.step(1 / 60);

  // 3 consecutive reset-and-trigger runs with identical seed must produce identical state & unit ID 1
  const snaps = [];
  for (let run = 0; run < 3; run++) {
    assert.equal(rAlien.trigger({ ...ALIEN_PROFILES.colossus, lifetime: 36 }, { x: 0, y: 0, z: 0 }, 8181, rSim.time), true);
    assert.equal(rAlien.units[0].id, 1, `run ${run}: unit id must reset cleanly to 1`);
    for (let t = 0; t < 480; t++) {
      rSim.time += 1 / 60;
      rAlien.step(1 / 60);
      curWorld.step();
    }
    const st = rAlien.units[0].rig.state;
    snaps.push({ phase: st.phase, x: st.pelvis.x, y: st.pelvis.y, z: st.pelvis.z, roll: st.roll });
    rAlien.reset();
    rMp.reset();
    rLat.reset();
    rMpm.reset();
    rSim.time = 0;
    assert.equal(rMp.stats().legProxyUnits, 0);
    assert.equal(rLat.stats().lattices, 0);
    assert.equal(rAlien.rifts.length, 0);
    assert.equal(rCtx.GRADE.uniforms.uRiftRebound.value[0].w, 0);
    assert.equal(rCtx.GRADE.uniforms.uRiftWave.value[0].w, 0);
    assert.equal(rCtx.GRADE.uniforms.uAirKeep.value[0].w, 0);
  }
  assert.deepEqual(snaps[0], snaps[1], 'repeat run 2 must match run 1 identically');
  assert.deepEqual(snaps[1], snaps[2], 'repeat run 3 must match run 2 identically');

  // Evicting a dead tripod when a 4th spawns prefers the dead carcass, and replacing Rapier world never touches freed handles
  rAlien.trigger(ALIEN_PROFILES.colossus, { x: 0, y: 0, z: 0 }, 101, 0);
  rAlien.trigger(ALIEN_PROFILES.colossus, { x: 400, y: 0, z: 0 }, 102, 0);
  rAlien.trigger(ALIEN_PROFILES.colossus, { x: -400, y: 0, z: 0 }, 103, 0);
  rAlien.units[1].rig.state.dead = true;
  rAlien.units[1].rig.state.phase = 'DEAD';
  const deadId = rAlien.units[1].id;
  rAlien.trigger(ALIEN_PROFILES.colossus, { x: 0, y: 0, z: 400 }, 104, 0);
  assert.equal(rAlien.units.length, 3);
  assert.equal(rAlien.units.some(u => u.id === deadId), false, 'eviction must remove the dead carcass before live tripods');

  // Swap Rapier world out from under multiphysics & lattice safely
  const oldWorld = curWorld;
  curWorld = new R.World({ x: 0, y: -9.81, z: 0 });
  curWorld.timestep = 1 / 60;
  oldWorld.free();
  rAlien.reset();
  rMp.reset();
  rLat.reset();
  assert.equal(rMp.stats().legProxyUnits, 0);

  // Staggered Titan Incursion startTime holds later units until sim.time reaches their startTime
  rSim.time = 0;
  rAlien.trigger(ALIEN_PROFILES.incursion, { x: 0, y: 0, z: 0 }, 555, 0);
  assert.ok(rAlien.units[1].rig.state.startTime > 0 && rAlien.units[2].rig.state.startTime > rAlien.units[1].rig.state.startTime);
  for (let t = 0; t < 60; t++) { rSim.time += 1 / 60; rAlien.step(1 / 60); }
  assert.ok(rAlien.units[0].rig.state.age > 0.5 && rAlien.units[1].rig.state.age === 0, 'staggered unit 1 must stay dormant until startTime');

  // headYaw - yaw wrap across +-PI produces no > PI visual rotation in tripod-mesh
  const vis = rAlien.units[0].visual;
  const vst = rAlien.units[0].rig.state;
  vst.submerged = false; vst.emergeK = 1; vst.phase = 'ROAMING';
  vst.yaw = Math.PI - 0.05; vst.headYaw = -Math.PI + 0.05;
  vis.sync(1.0);
  const headObj = vis.root.getObjectByName('disaster-tripod-head');
  assert.ok(headObj && Math.abs(headObj.rotation.y) < 0.25, `wrapped head rotation must stay small across +-PI (got ${headObj?.rotation.y})`);

  // Deduplication checks: no legacy ragdollPhase/stepLock/attrOn crash, no duplicate removeTripodColliders, no projSounded
  const mpSrc = await readFile(new URL('../src/disaster/multiphysics.js', import.meta.url), 'utf8');
  assert.ok(!mpSrc.includes('ragdollPhase') && !mpSrc.includes('const stepLock =') && mpSrc.includes('const attrOn =') && mpSrc.includes('const clipOn ='));
  const aiSrc2 = await readFile(new URL('../src/disaster/alien-incursion.js', import.meta.url), 'utf8');
  assert.ok(!aiSrc2.includes('projSounded') && aiSrc2.includes('sim.lattice?.removeLattice?.'));
  const mfSrc2 = await readFile(new URL('../src/disaster/meteor-field.js', import.meta.url), 'utf8');
  assert.ok(!mfSrc2.includes('bLife2') && mfSrc2.includes('clock = 0;'));
  const emSrc = await readFile(new URL('../src/disaster/alien-emergence.js', import.meta.url), 'utf8');
  assert.ok(emSrc.includes('now = 0;') && emSrc.includes('bolt.simTime'));

  rAlien.reset();
  rMp.dispose();
  rLat.dispose();
  rMpm.dispose();
  rRes.dispose?.();
  curWorld.free();
});

test('v18 Monas foundation/plaza ownership separation, statue plinth retention & vertical FFD slicing', async () => {
  const { readFile } = await import('node:fs/promises');
  resetAlienTuning();

  // 1) Statues (e.g. Selamat Datang / Patung Pemuda) keep their pedestal plinth anchored under implodeRift
  const simMock = { time: 5, pressure: () => 0.15, query: () => [], ledger: { entities: new Map() } };
  const riftEvt = {
    id: 'rift:v18', riftId: 7, seed: 1818, x: -39, y: 0, z: -760, vx: 0, vy: 0, vz: 0,
    implode: true, emergenceOnly: false, crater: 0, domeRx: 44, reach: 500, strength: 1.0,
  };
  const statue = makeBuilding('statue-1', 201, -43, -912, -35, -904, 0, 36, 'concrete');
  statue.kind = 'm';
  statue.rec = { id: 'statue-1', n: 'Monumen Selamat Datang', t: 'monument' };
  const stRes = solve(simMock, riftEvt, { entity: statue, distance: 140, direct: false, x: -39, z: -904, dx: 0, dz: -1, tx: 1, tz: 0 }, null, 1);
  assert.equal(stRes.arch.kind, 'statue');
  assert.equal(stRes.state, 3, 'statue figure must detach above plinth without lifting pedestal');
  assert.ok(Math.abs(stRes.cutY - 0.62 * 36) < 1e-6, `statue cutY=${stRes.cutY}`);

  // 2) Monas podium (plaza:true) & pelataran (plaza:true) remain grounded (state<=2) and never flood spatial cells
  const plaza = makeBuilding('monas_pelataran', 202, -168, -1037, 89, -780, 0, 1.5, 'concrete');
  plaza.rec = { id: 'monas_pelataran', plaza: true, t: 'plaza', m: 'concrete' };
  const plRes = solve(simMock, riftEvt, { entity: plaza, distance: 20, direct: false, x: -39, z: -780, dx: 0, dz: -1, tx: 1, tz: 0 }, null, 1);
  assert.ok(plRes.arch.ground && plRes.state === 2 && plRes.cutY === 1.5);
  const { damageUniforms, FID_PAGES } = await import('../src/disaster/damage-gpu.js');
  const res = createResourceRegistry();
  const dvCtx = { resources: res, SX0: -512, SX1: 512, SZ0: -1200, SZ1: -400, getGroundY: () => 0 };
  const dv = createDamageView(dvCtx, simMock);
  dv.damage(plRes);
  const tex = damageUniforms(dvCtx).uDamageAtlas.value;
  assert.ok(tex?.image?.data, 'damage atlas texture must be allocated for plaza fid');
  const d = tex.image.data;
  const fidPtr = (202 >> 8) * 4;
  const fidPage = d[fidPtr] | (d[fidPtr + 1] << 8) | (d[fidPtr + 2] << 16);
  assert.ok(fidPage > 0, 'plaza fid page must be written');
  assert.equal(d[(fidPage * 256 + (202 & 255)) * 4 + 2], 2, 'plaza fid cell must record state=2');
  let spatialPages = 0;
  for (let k = FID_PAGES; k < FID_PAGES + 1024; k++) if (d[k * 4] | d[k * 4 + 1] | d[k * 4 + 2]) spatialPages++;
  assert.equal(spatialPages, 0, 'intact ground plaza must not allocate/flood spatial damage pages');

  // 3) Monas superstructure (93.5x92 m OSM ring, 140 m top) slices along architectural seams >= 18.2 m with vertical FFD on obelisk
  const monas = makeBuilding('w1159084257', 203, -86, -954, 7.5, -862, 0, 140, 'concrete');
  monas.rec = { id: 'w1159084257', n: 'Monumen Nasional', mon: 1, bespoke: true, sliceY: [25, 66, 107] };
  const well = { id: 'rift:7', x: -39, z: -760, baseY: 0, groundY: 0, Rx: 44, Ry: 26, Rz: 44, targetRx: 44, pullG: 165, pullRadius: 500, spinSign: 1, strength: 1, active: true };
  const colSim = { time: 5, gravityWells: [well], ledger: { entities: new Map() } };
  const colCtx = { scene: new THREE.Scene(), resources: res, getGroundY: () => 0, state: {} };
  const falls = createCollapses(colCtx, colSim);
  const monRec = solve(simMock, riftEvt, { entity: monas, distance: 102, direct: false, x: -39, z: -862, dx: 0, dz: -1, tx: 1, tz: 0 }, null, 1);
  assert.ok(Math.abs(monRec.cutY - 0.13 * 140) < 1e-6);
  const head = falls.release(monRec, 140, riftEvt);
  assert.ok(head, 'Monas superstructure release must emit FFD slices');
  const slices = falls.bodies.filter(b => b.id === 'w1159084257').sort((a, b) => a.cut - b.cut);
  assert.equal(slices.length, 4, `expected 4 architectural slices, got ${slices.length}`);
  assert.ok(Math.abs(slices[0].cut - 18.2) < 1e-6 && slices[0].top === 25, 'slice 0 is upper cawan (18.2..25)');
  assert.ok(slices[0].edgeLower && Math.abs(slices[0].edgeLower.cutY - 18.2) < 1e-6, 'bottom slice matches standing stump edge');
  assert.deepEqual(slices.slice(1).map(s => [s.cut, s.top]), [[25, 66], [66, 107], [107, 140]]);
  for (const s of slices) assert.ok(s.cut >= 18.2 - 1e-6, `no Monas slice may start below embedded root (${s.cut})`);
  for (const s of slices.slice(1)) {
    assert.equal(s.edgeLower, null, `internal seam at ${s.cut} m must stay airtight`);
    assert.equal(s.ffd.vertical, true, `obelisk slice ${s.cut}..${s.top} m must orient FFD vertically (w=${s.w.toFixed(1)}, L=${s.L.toFixed(1)})`);
    assert.ok(s.w < 20, `obelisk slice must use shaft section width, not 93 m podium bbox (w=${s.w.toFixed(1)})`);
  }
  falls.reset();
  res.dispose?.();

  // 4) Source ownership guard: zero ctx.state.MONAS.id bound to podium, stairs, 257 m pelataran, paths, urns, or north pavilion
  const src = await readFile(new URL('../src/world/landmarks/monas-hi-plazas.js', import.meta.url), 'utf8');
  const t0Idx = src.indexOf('const T0 = 6.01, TW_H = 31.2;');
  const bpIdx = src.indexOf('if (Bp._cnt > 0)', t0Idx);
  assert.ok(t0Idx > 0 && bpIdx > t0Idx);
  const realmBlock = src.slice(t0Idx, bpIdx);
  assert.equal(realmBlock.includes('ctx.state.MONAS.id'), false, 'podium, pelataran, paths, urns, and north pavilion must never bind ctx.state.MONAS.id');
  assert.ok(src.includes("id: 'monas_podium'") && src.includes("id: 'monas_pelataran'") && src.includes("id: 'monas_north_pavilion'"));
  assert.ok(src.includes('isMonasP && p.h <= 6.6'), 'OSM podium parts (<= 6.6 m) must route to monasPodiumId');

  // 5) multiphysics ABSORBED must preserve rooted monument/statue stump ledger state while zeroing unrooted towers
  const mpRes = createResourceRegistry();
  const mpLedger = new Map();
  mpLedger.set('w1159084257', { ...monRec });
  const unrooted = { id: 'tow-1', fid: 204, entity: makeBuilding('tow-1', 204, 0, 0, 20, 20, 0, 80, 'glass'), state: 4, cutY: 0, arch: { kind: 'tower', root: 0 } };
  mpLedger.set('tow-1', unrooted);
  const mp = createMultiphysics({ resources: mpRes, state: {} }, { time: 6, ledger: { entities: mpLedger }, gravityWells: [], debris: {} });
  mp.transition('w1159084257', ENTITY_STAGE.ABSORBED, { massNorm: 0.4 });
  assert.equal(mpLedger.get('w1159084257').state, 3, 'absorbing an upper slice must keep rooted monument state=3');
  assert.ok(Math.abs(mpLedger.get('w1159084257').cutY - 18.2) < 1e-6, 'absorbing an upper slice must keep rooted monument cutY=18.2');
  mp.transition('tow-1', ENTITY_STAGE.ABSORBED, { massNorm: 0.4 });
  assert.equal(mpLedger.get('tow-1').state, 4);
  assert.equal(mpLedger.get('tow-1').cutY, -0.5);
  mp.dispose();
  mpRes.dispose?.();
});

test('v19 Unified crisp 3D rift smoke, multi-tripod death smoke isolation, chevron obsidian legs, arrival tremble, and 3 distinct death choreographies', async () => {
  const { readFile } = await import('node:fs/promises');
  resetAlienTuning();

  // 1) Compact crisp alienVolumePlan + stronger faster rebound + zero duplicate sprite residual vents
  const cPlan = alienVolumePlan({ x: 0, z: 0, targetRx: ALIEN_PROFILES.colossus.domeRx, targetRy: ALIEN_PROFILES.colossus.domeRy, spec: ALIEN_PROFILES.colossus });
  const tPlan = alienVolumePlan({ x: 0, z: 0, targetRx: ALIEN_PROFILES.titan.domeRx, targetRy: ALIEN_PROFILES.titan.domeRy, spec: ALIEN_PROFILES.titan });
  assert.ok(cPlan.L <= 460 && cPlan.H <= 120, `Colossus rift domain must stay compact (got ${cPlan.L}x${cPlan.H})`);
  assert.ok(tPlan.L >= 700 && tPlan.L <= 740 && tPlan.H <= 176, `Titan rift domain must stay compact (got ${tPlan.L}x${tPlan.H})`);
  const rbC = alienReboundFront({ refRx: ALIEN_PROFILES.colossus.domeRx, strength: ALIEN_TUNING_DEFAULTS.reboundStrength, radiusMul: ALIEN_TUNING_DEFAULTS.reboundRadiusMul }, 0.02);
  const rbT = alienReboundFront({ refRx: ALIEN_PROFILES.titan.domeRx, strength: ALIEN_TUNING_DEFAULTS.reboundStrength, radiusMul: ALIEN_TUNING_DEFAULTS.reboundRadiusMul }, 0.02);
  assert.ok(rbC.vFront >= 280 && rbT.vFront >= 380, `pinch-off compression push must be punchy (col=${rbC.vFront.toFixed(0)}, titan=${rbT.vFront.toFixed(0)} m/s)`);
  assert.ok(rbC.rMax <= 200 && rbT.rMax <= 325, `rebound radius must stay compact (col=${rbC.rMax.toFixed(0)}, titan=${rbT.rMax.toFixed(0)} m)`);
  const vxSrc = await readFile(new URL('../src/disaster/alien-vortex.js', import.meta.url), 'utf8');
  const aiSrc = await readFile(new URL('../src/disaster/alien-incursion.js', import.meta.url), 'utf8');
  assert.equal(vxSrc.includes('spawnResidualVent'), false, 'alien-vortex must not stack duplicate sprite vents on top of unified 3D fluid');
  assert.equal(aiSrc.includes('spawnResidualVent'), false, 'alien-incursion death impact must not stack duplicate sprite vents on top of unified 3D fluid');
  const pmfSrc = await readFile(new URL('../src/post/meteor-field.js', import.meta.url), 'utf8');
  assert.ok(pmfSrc.includes('float detailCell = info.y > .5 ? clamp(cell * .50, 2.8, 6.4)'), 'raymarch must cap alien/death sub-voxel detail cell');
  assert.ok(pmfSrc.includes('vec3 advOff = info.y > .5 ? vec3(-wind.x * .82'), 'raymarch must wind-advect sub-voxel detail noise');
  assert.ok(!pmfSrc.includes('1. / max(.28, sqrt(max(.01, VI.z)))'), 'late opacity-boost pop in erosive fade must stay removed');
  assert.ok(pmfSrc.includes('fr = fr * fr * (3. - 2. * fr)') && pmfSrc.includes('ALIEN_OCT_ROT') && pmfSrc.includes('float dtAlien =') && pmfSrc.includes('float nPuff ='), 'C1 Hermite meteorVol, orthogonal rotated octaves, AABB-locked dtAlien, and billow nPuff must stay wired');

  // 2) Leg shader redesigned (no generic sin(t * 340.0) stripes, chevron greaves + knee shield + v19 key)
  const legSrc = await readFile(new URL('../src/disaster/tripod-mesh.js', import.meta.url), 'utf8');
  assert.equal(legSrc.includes('t * 340.0'), false, 'generic horizontal rubber-hose stripe rings must be removed');
  assert.ok(legSrc.includes('_chevT') && legSrc.includes('kneePlate') && legSrc.includes("'disaster-tripod-leg-v19'"));

  // 3) Subtle arrival tremble (near-zero roll/pitch swing vs old heavy heave/breach)
  const trOut = { a: 0, b: 0, roll: 0, pitch: 0 };
  let peakRoll = 0, peakDisp = 0;
  for (let i = 0; i < 120; i++) {
    tremorAt(i * 0.015, { amp: 0.0068, hz: 10.5, dur: 1.2, kind: 'tremble', seed: 7 }, trOut);
    peakRoll = Math.max(peakRoll, Math.abs(trOut.roll));
    peakDisp = Math.max(peakDisp, Math.hypot(trOut.a, trOut.b));
  }
  assert.ok(peakRoll < 0.0003, `arrival tremble roll must stay tiny (got ${peakRoll.toFixed(6)} rad)`);
  assert.ok(peakDisp < 0.012, `arrival tremble displacement must stay restrained (got ${peakDisp.toFixed(5)})`);
  const emSrc = await readFile(new URL('../src/disaster/alien-emergence.js', import.meta.url), 'utf8');
  assert.ok(emSrc.includes("impulse.kind = 'tremble'") && !aiSrc.includes("kind: 'heave'"));

  // 4) All 3 procedural rigid-toppling death archetypes: distinct, continuous, exact L1/L2/L3, locked knee/hock, zero instant snaps
  assert.deepEqual(DEATH_VARIANTS, ['LATERAL_TOPPLING', 'FORWARD_TOPPLING', 'BACKWARD_TOPPLING']);
  const kin = {};
  for (const variant of DEATH_VARIANTS) {
    let impactSnap = null, impactCount = 0;
    const rig = createTripodEntity({ ...ALIEN_PROFILES.colossus, lifetime: 32, deathVariant: variant }, { x: 0, y: 0, z: 0 }, 1337, 0, {
      groundAt: () => 0, queryBuildings: () => [], inside: () => true, isRiftVoid: () => false,
      onDeathImpact: st => {
        impactCount++;
        const u = yxzUp(st.pitch, st.yaw, st.roll, { x: 0, y: 0, z: 0 });
        impactSnap = { roll: st.roll, pitch: st.pitch, yaw: st.yaw, tilt: Math.acos(Math.max(-1, Math.min(1, u.y))) };
      },
    });
    let prev = null, maxDroll = 0, maxDpitch = 0, maxDyaw = 0;
    for (let t = 0; t < 6000 && !rig.state.dead; t++) {
      rig.step(1 / 60);
      const st = rig.state;
      if (st.phase === 'DYING' && prev && prev.phase === 'DYING') {
        maxDroll = Math.max(maxDroll, Math.abs(wrapAngle(st.roll - prev.roll)));
        maxDpitch = Math.max(maxDpitch, Math.abs(wrapAngle(st.pitch - prev.pitch)));
        maxDyaw = Math.max(maxDyaw, Math.abs(wrapAngle(st.yaw - prev.yaw)));
      }
      prev = { phase: st.phase, roll: st.roll, pitch: st.pitch, yaw: st.yaw };
    }
    assert.equal(rig.state.dead, true, `${variant}: must finish dying`);
    assert.deepEqual(rig.state.deathStagesSeen, [...DEATH_STAGES]);
    assert.equal(impactCount, 1, `${variant}: onDeathImpact once`);
    assert.ok(impactSnap.tilt >= 1.26, `${variant}: fallen tilt=${impactSnap.tilt.toFixed(2)}`);
    assert.ok(maxDroll <= 0.045 && maxDpitch <= 0.040 && maxDyaw <= 0.030,
      `${variant}: smooth deltas (dR=${maxDroll.toFixed(4)}, dP=${maxDpitch.toFixed(4)}, dY=${maxDyaw.toFixed(4)})`);
    assert.ok(rig.state.metrics.maxSegLenErr < 0.01, `${variant}: exact L1/L2/L3`);
    assert.ok((rig.state.metrics.maxDeathKneeErr || 0) < 1e-4 && (rig.state.metrics.maxDeathHockErr || 0) < 1e-4, `${variant}: locked knee/hock`);
    const maxLegY = Math.max(...rig.state.legs.flatMap(L => [L.joints.j1.y, L.joints.j2.y, L.joints.j3.y]));
    assert.ok(maxLegY <= 22, `${variant}: dead legs flat (${maxLegY.toFixed(1)} m)`);
    kin[variant] = { impactSnap };
  }
  assert.ok(Math.abs(kin.LATERAL_TOPPLING.impactSnap.roll) >= 1.25 && Math.abs(kin.LATERAL_TOPPLING.impactSnap.pitch) <= 0.45,
    `LATERAL_TOPPLING must land on flank (r=${kin.LATERAL_TOPPLING.impactSnap.roll.toFixed(2)}, p=${kin.LATERAL_TOPPLING.impactSnap.pitch.toFixed(2)})`);
  assert.ok(kin.FORWARD_TOPPLING.impactSnap.pitch >= 1.20 && Math.abs(kin.FORWARD_TOPPLING.impactSnap.roll) <= 0.40,
    `FORWARD_TOPPLING must pitch forward onto brow (r=${kin.FORWARD_TOPPLING.impactSnap.roll.toFixed(2)}, p=${kin.FORWARD_TOPPLING.impactSnap.pitch.toFixed(2)})`);
  assert.ok(kin.BACKWARD_TOPPLING.impactSnap.pitch <= -1.20 && Math.abs(kin.BACKWARD_TOPPLING.impactSnap.roll) <= 0.40,
    `BACKWARD_TOPPLING must pitch backward (r=${kin.BACKWARD_TOPPLING.impactSnap.roll.toFixed(2)}, p=${kin.BACKWARD_TOPPLING.impactSnap.pitch.toFixed(2)})`);

  // 5) Titan Incursion assigns all 3 distinct death variants with zero duplicates across seeds + single-spawn dedupe
  const incRes = createResourceRegistry();
  const incCtx = {
    resources: incRes,
    CFG: { mobileLite: false },
    U: {},
    getGroundY: () => 0,
    analyticalPicker: { setSupportedHeight() {}, buildingsInBox: () => [] },
    inRing: () => false,
    waterSurfaces: [],
    fountainBasins: [],
  };
  const incSim = createSimulation(incCtx);
  const inc = createAlienIncursion(incCtx, incSim);
  for (const seed of [11, 42, 99, 2025, 7777]) {
    inc.reset();
    inc.trigger(ALIEN_PROFILES.incursion, { x: 0, z: 0 }, seed, 0);
    const vs = inc.units.map(u => u.rig.state.deathVariant);
    assert.equal(new Set(vs).size, 3, `seed ${seed}: Titan Incursion must assign 3 distinct death variants (got ${vs.join(',')})`);
  }
  inc.reset();
  inc.trigger(ALIEN_PROFILES.colossus, { x: -400, z: 0 }, 100, 0);
  inc.trigger(ALIEN_PROFILES.colossus, { x: 400, z: 0 }, 100, 1);
  assert.notEqual(inc.units[0].rig.state.deathVariant, inc.units[1].rig.state.deathVariant, 'consecutive single spawns must not duplicate active death variant');
  inc.dispose?.();
  incRes.dispose?.();

  // 6) Multi-tripod death smoke isolation in createMeteorField (3 carcasses + active rift + ordinary footsteps)
  const mfRes = createResourceRegistry();
  const mfCtx = {
    resources: mfRes,
    CFG: { mobileLite: false },
    renderer: { capabilities: { isWebGL2: true }, extensions: { has: () => true } },
    GRADE: { uniforms: { tMeteorVol: { value: null }, uMeteorFieldCount: { value: 0 } } },
    getGroundY: () => 0,
  };
  const mfSim = { time: 10, query: () => [], ledger: { entities: new Map() } };
  const mf = createMeteorField(mfCtx, mfSim, mfRes.createScope('v19-mf'), () => {});
  // Active rift at (0, 0) must NOT prevent a dying tripod at (80, 0) from getting its own aftermath slot
  assert.equal(mf.startAlien({ id: 9, x: 0, z: 0, groundY: 0, Rx: 90, Ry: 50, targetRx: 108, targetRy: 63, strength: 1, spinSign: 1, spec: ALIEN_PROFILES.titan, seed: 5 }), true);
  // Three separate dying tripods (unitId 1, 2, 3) including follow-up onDeathImpact on unitId 1
  for (const [uid, x, z] of [[1, 80, 0], [2, -700, 200], [3, 750, -300]]) {
    assert.equal(mf.injectBurst({ unitId: uid, x, y: 2, z, centerX: x, centerZ: z, r: 24, fine: 2, coarse: 1, soot: 0.3, dur: 1.5, priority: true, aftermath: true, H: 450, domainL: 680, domainH: 150, time: mfSim.time }), true);
  }
  const slots = mf.debug().slots;
  const aftUnits = new Set(slots.filter(f => f?.plan?.stride && f.aftermath).map(f => f.unitId));
  assert.deepEqual([...aftUnits].sort((a, b) => a - b), [1, 2, 3], `all 3 dead tripods must own isolated aftermath slots alongside the active rift (got ${[...aftUnits]})`);
  // Clear reset flag on unitId 1, then fire follow-up onDeathImpact: must NEVER wipe unitId 1's slot via f.reset = true
  const s1 = slots.find(f => f?.unitId === 1);
  s1.reset = false;
  assert.equal(mf.footContact({ unitId: 1, x: 95, y: 0, z: 5, centerX: 90, centerZ: 0, padR: 28, H: 450, loadK: 1, vy: -14, material: 'concrete', priority: true, aftermath: true, domainL: 680, domainH: 150, time: mfSim.time }), true);
  assert.equal(s1.reset, false, 'follow-up onDeathImpact for same unitId must not reset & wipe existing death smoke');
  // Ordinary walking footstep when all 4 slots are locked must be skipped instead of hijacking any aftermath slot
  assert.equal(mf.footContact({ x: 500, y: 0, z: 500, bodyX: 500, bodyZ: 500, padR: 10, H: 200, loadK: 0.7, vy: -4, material: 'asphalt', time: mfSim.time }), false);
  const aftUnitsAfter = new Set(slots.filter(f => f?.plan?.stride && f.aftermath).map(f => f.unitId));
  assert.deepEqual([...aftUnitsAfter].sort((a, b) => a - b), [1, 2, 3], 'ordinary footstep must never hijack a carcass aftermath slot');
  // Queue cap priority guard: 32 slots, lowest-priority evicted first
  const mfSrc2 = await readFile(new URL('../src/disaster/meteor-field.js', import.meta.url), 'utf8');
  assert.ok(mfSrc2.includes('fractureBursts.length >= 32') && mfSrc2.includes('const prio = b.aftermath ? 2 : b.priority ? 1 : 0;'));
  mf.reset();
  mfRes.dispose?.();

  // 7) Unified death-grade rift opening & decompression smoke + stale srcScratch kind=1 reset guard
  const dirtyOut = Array.from({ length: 8 }, () => ({ kind: 1, priority: false }));
  const nOpen = alienSourcesAt(cPlan, 0.25, dirtyOut, { Rx: 44, Ry: 26, ringOuterR: 98, strength: 1, spinSign: 1 });
  assert.equal(nOpen, 8);
  assert.ok(dirtyOut.every(s => s.kind === 0), 'alienSourcesAt must reset stale kind=1 left over from a prior stride slot');
  assert.ok(dirtyOut[0].fine >= 3.5, `rift opening burst must emit lush death-grade density (got fine=${dirtyOut[0].fine.toFixed(2)})`);
  const rbOut = Array.from({ length: 8 }, () => ({ kind: 0 }));
  const nRb = alienReboundSourcesAt(cPlan, { refRx: 44, strength: 4.4, radiusMul: 4.2, seed: 7 }, 0.12, rbOut);
  assert.equal(nRb, 8, 'decompression blast must emit 8 seeded asymmetric kind=0 rim collar lobes');
  assert.ok(rbOut.every(s => s.kind === 0), 'all rift aftermath collar emitters must use kind=0 sphere sources');
  assert.ok(rbOut.every(s => Math.hypot(s.x, s.z) >= 44 * 0.85), 'zero emitter at (0, 0): every lobe sits on the outer collar');
  assert.ok(rbOut.every(s => s.x * s.vx + s.z * s.vz > 0 && s.vy > 0), 'every collar lobe must launch radially outward and upward');
  assert.equal(alienReboundSourcesAt(cPlan, { refRx: 44, strength: 4.4, radiusMul: 4.2, seed: 7 }, 3.0, rbOut), 0, 'rebound injectors must stop cleanly after decompression burst so wind drift takes over');
  setAlienTuning('global', 'reboundScour', 0);
  assert.equal(alienReboundSourcesAt(cPlan, { refRx: 44, strength: 4.4, radiusMul: 4.2, seed: 7 }, 0.12, rbOut), 0, 'reboundScour=0 must disable extra rebound injection cleanly');
  resetAlienTuning();

  // 8) Tightened rift pull/impact radii + prolonged oleng + zero dead-leg terrain penetration on uneven hills
  assert.equal(ALIEN_PROFILES.colossus.reach, 210);
  assert.equal(ALIEN_PROFILES.titan.reach, 420);
  assert.equal(ALIEN_PROFILES.incursion.reach, 370);
  const hillY = (x, z) => 5.5 * Math.sin(x * 0.018) * Math.cos(z * 0.016) + 2.5 * Math.sin((x + z) * 0.032);
  let staggerTicks = 0;
  let staggerRollSwing = 0;
  const hillRig = createTripodEntity({ ...ALIEN_PROFILES.colossus, lifetime: 28, deathVariant: 'LATERAL_TOPPLING' }, { x: 0, y: hillY(0, 0), z: 0 }, 888, 0, {
    groundAt: hillY, queryBuildings: () => [], inside: () => true, isRiftVoid: () => false,
  });
  let minR = 0, maxR = 0;
  for (let t = 0; t < 6000 && !hillRig.state.dead; t++) {
    hillRig.step(1 / 60);
    if (hillRig.state.phase === 'DYING' && (hillRig.state.deathStage === 'MOTOR_DYSFUNCTION' || hillRig.state.deathStage === 'FAILED_RECOVERY')) {
      staggerTicks++;
      minR = Math.min(minR, hillRig.state.roll);
      maxR = Math.max(maxR, hillRig.state.roll);
    }
  }
  staggerRollSwing = maxR - minR;
  assert.equal(hillRig.state.dead, true, 'hill tripod must finish dying');
  assert.ok(staggerTicks >= 240, `MOTOR_DYSFUNCTION+FAILED_RECOVERY must last >= 4.0 s before toppling (got ${(staggerTicks / 60).toFixed(2)} s)`);
  assert.ok(staggerRollSwing >= 0.45, `pre-topple oleng must visibly sway side-to-side (swing=${staggerRollSwing.toFixed(2)} rad)`);
  const sk = hillRig.state.scaleK;
  for (let i = 0; i < 3; i++) {
    const bz = hillRig.state.legs[i].bezier;
    for (let s = 0; s <= 6; s++) {
      const t = s / 6, it = 1 - t;
      const w0 = it * it * it, w1 = 3 * it * it * t, w2 = 3 * it * t * t, w3 = t * t * t;
      const sx = bz.p0.x * w0 + bz.p1.x * w1 + bz.p2.x * w2 + bz.p3.x * w3;
      const sy = bz.p0.y * w0 + bz.p1.y * w1 + bz.p2.y * w2 + bz.p3.y * w3;
      const sz = bz.p0.z * w0 + bz.p1.z * w1 + bz.p2.z * w2 + bz.p3.z * w3;
      const needY = hillY(sx, sz) + (0.60 - 0.32 * t) * sk;
      assert.ok(sy >= needY - 0.05, `dead leg ${i} sample t=${t.toFixed(2)} buried below uneven terrain (${sy.toFixed(2)} < ${needY.toFixed(2)})`);
    }
  }

  // 9) Ghost-obstacle invalidation on in-place state 2 -> 4 (unchanged entities.size) + reboundAlien + cohesive nRb wave floor
  const obsRes = createResourceRegistry();
  const obsCtx = {
    resources: obsRes,
    CFG: { mobileLite: false },
    renderer: { capabilities: { isWebGL2: true }, extensions: { has: () => true } },
    GRADE: { uniforms: { tMeteorVol: { value: null }, uMeteorFieldCount: { value: 0 } } },
    getGroundY: () => 0,
  };
  const tower = { id: 'tower-1', x0: -25, x1: 25, z0: -25, z1: 25, y1: 68 };
  const ents = new Map([['tower-1', { state: 2, cutY: 60 }]]);
  const obsSim = { time: 5, query: () => [tower], ledger: { entities: ents } };
  const omf = createMeteorField(obsCtx, obsSim, obsRes.createScope('v19-obs'), () => {});
  const L = omf.layout;
  const centerVoxel = (slotIdx, j) => {
    const tx = j % L.tx, ty = Math.floor(j / L.tx);
    const i2 = L.nx >> 1, k2 = L.nz >> 1;
    return omf.debug().obs.image.data[(slotIdx * L.slotHeight + ty * L.nz + k2) * L.width + tx * L.nx + i2];
  };
  assert.equal(omf.startAlien({ id: 77, x: 0, z: 0, groundY: 0, Rx: 40, Ry: 24, targetRx: 44, targetRy: 26, strength: 1, spinSign: 1, spec: ALIEN_PROFILES.colossus, seed: 3 }), true);
  assert.equal(centerVoxel(0, Math.floor(L.ny * 0.45)), 255, 'standing/damaged skyscraper must mark elevated tObs voxel solid');
  // Upgrade state 2 -> 4 in-place (entities.size stays 1!) and pinch-off rebound: ghost solid must clear immediately
  ents.set('tower-1', { state: 4, cutY: 0 });
  assert.equal(ents.size, 1);
  assert.equal(omf.reboundAlien({ id: 77, x: 0, z: 0, refRx: 44, strength: 4.4, dur: 0.48, born: 5 }), true);
  assert.equal(centerVoxel(0, Math.floor(L.ny * 0.45)), 0, 'reboundAlien must clear destroyed skyscraper ghost obstacle even when entities.size is unchanged');
  // Second slot: verify periodic obstacleStamp polling clears state 2 -> 4 after 18 ticks with unchanged entities.size
  ents.set('tower-1', { state: 2, cutY: 60 });
  assert.equal(omf.startAlien({ id: 78, x: 0, z: 0, groundY: 0, Rx: 40, Ry: 24, targetRx: 44, targetRy: 26, strength: 1, spinSign: 1, spec: ALIEN_PROFILES.colossus, seed: 4 }), true);
  assert.equal(centerVoxel(1, Math.floor(L.ny * 0.45)), 255);
  ents.set('tower-1', { state: 4, cutY: 0 });
  for (let t = 0; t < 18; t++) { obsSim.time += 1 / 60; omf.step(1 / 60); }
  assert.equal(centerVoxel(1, Math.floor(L.ny * 0.45)), 0, 'periodic obstacleStamp check must rebuild tObs on in-place state 2 -> 4');
  assert.ok(mfSrc2.includes('eyeMask = uSink[s].x < -0.5 ? smoothstep(uSink[s].y * .78, uSink[s].y * 1.18, r) : 1.0') && !mfSrc2.includes('float alienReboundP('), 'rift aftermath must use meteor uFront eyeMask with no legacy alienReboundP Dirichlet spike');
  // 10) Meteor/nuclear 3D fluid isolation: never inherit alien aftermath wind shear, 420 m/s clamp, C1 Hermite, or wide edge fade
  assert.ok(mfSrc2.includes('MAX_SUBSTEPS = 3') && mfSrc2.includes('bool isAfterShear = sk.x >= -0.5 && abs(sk.z) <= .005 && sk.w > 1.5 && uWind[s].z > 0.45;') && mfSrc2.includes('clamp(v, vec3(-160.), vec3(160.))'), 'meteor/nuclear/rift_aftermath 3D fluid must keep HEAD MAX_SUBSTEPS=3, 160 m/s meteor clamp, and unhijacked ambient wind shear');
  assert.ok(pmfSrc.includes('bool isAlienSlot = uMeteorFieldInfo[i].y > .5;') && pmfSrc.includes('smoothstep(.4, .49, length(q.xz - .5))') && pmfSrc.includes('meteorVol(vec3 q, float slot, bool c1)'), 'meteor/nuclear raymarch must keep HEAD linear meteorVol and (.4, .49) box fade');

  // 11) Opsi 1 in-place rift_aftermath handoff (meteor-grade 3D fluid & raymarch parity, zero reset/extra slot, hollow cavity)
  assert.equal(DUST_MATERIAL_DEFAULTS.rift_aftermath.matGlow, 0);
  assert.equal(DUST_MATERIAL_DEFAULTS.rift_aftermath.matThermalBounce, 0);
  assert.equal(materialKind('rift_aftermath'), 'rift_aftermath');
  const aft = riftAftermathCharacter(44, 7);
  assert.equal(aft.C.load, 3.1);
  assert.equal(aft.C.vorticity, 0.90);
  assert.equal(aft.C.buoyancy, 0);
  assert.equal(aft.C.spread, 1.05);
  assert.equal(aft.lobes.length, 8);
  const rbMeta = { refRx: 44, strength: 4.4, radiusMul: 4.2, seed: 7 };
  const rg0 = riftAftermathRingsAt(cPlan, rbMeta, 0.2);
  const rg1 = riftAftermathRingsAt(cPlan, rbMeta, 1.0);
  const rg2 = riftAftermathRingsAt(cPlan, rbMeta, 5.0);
  assert.ok(rg0.front && rg0.front.r >= 44 * 0.62, `riftAftermath front must start at >= 0.62*refRx (got ${rg0.front?.r})`);
  assert.ok(rg1.front.r > rg0.front.r && rg1.innerCut > rg0.innerCut && rg2.innerCut >= rg1.innerCut, 'front and hollow innerCut must expand monotonically');
  assert.ok(rg0.ambient < 0.05 && rg2.ambient > 0.65 && rg2.ambient < 1, `ambient wind handoff must start near 0 and climb toward 1 (got ${rg0.ambient.toFixed(2)} -> ${rg2.ambient.toFixed(2)})`);
  assert.equal(riftAftermathRingsAt(cPlan, rbMeta, 8.0).ambient, 1, 'ambient wind handoff must saturate cleanly to 1.0 by 8 s');
  setAlienTuning('global', 'reboundHollow', 0);
  assert.equal(riftAftermathRingsAt(cPlan, rbMeta, 0.5).innerCut, 0, 'reboundHollow=0 must collapse innerCut cleanly to 0');
  resetAlienTuning();
  // Verify in-place handoff preserves slot.reset === false and exact box geometry (L, H, cx, cz)
  const slot0 = omf.debug().slots[0];
  assert.equal(omf.startAlien({ id: 79, x: 12, z: -8, groundY: 0, Rx: 40, Ry: 24, targetRx: 44, targetRy: 26, strength: 1, spinSign: 1, spec: ALIEN_PROFILES.colossus, seed: 9 }), true);
  const slot2 = omf.debug().slots.find(s => s && s.alienId === 79);
  assert.ok(slot0 && slot2);
  slot2.reset = false;
  const { L: prevL, H: prevH, cx: prevCx, cz: prevCz } = slot2.plan;
  assert.equal(omf.reboundAlien({ id: 79, x: 12, z: -8, refRx: 44, strength: 4.4, dur: 0.48, born: obsSim.time }), true);
  assert.equal(slot2.reset, false, 'reboundAlien must perform in-place handoff without setting slot.reset = true');
  assert.equal(slot2.plan.L, prevL);
  assert.equal(slot2.plan.H, prevH);
  assert.equal(slot2.plan.cx, prevCx);
  assert.equal(slot2.plan.cz, prevCz);
  assert.equal(slot2.plan.C.load, 3.1);
  assert.equal(slot2.plan.C.vorticity, 0.90);
  assert.equal(slot2.rebound.kickLeft, 1);
  assert.ok(mfSrc2.includes('!((slots[s].plan?.alien && !slots[s].rebound) || slots[s].plan?.stride)'), 'rift_aftermath must receive full Jacobi iterations');
  assert.ok(mfSrc2.includes('isRiftAft ? 2 : plan.nuclear ? 1 : 0'), 'rift_aftermath must publish info.x = 2');
  assert.ok(pmfSrc.includes('float isRiftAft = step(1.5, info.x);'), 'post meteor-field must decode info.x == 2 as isRiftAft');
  omf.reset();
  obsRes.dispose?.();
});

test('v21: full rift destruction & onRiftPinchOff leaves zero floaters across every entity class', async () => {
  resetAlienTuning();
  const { readFile } = await import('node:fs/promises');
  const res = createResourceRegistry();
  const makeLine = (x0, z0, x1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0) || 1;
    const tx = (x1 - x0) / L, tz = (z1 - z0) / L;
    return { L, atInto(s, out) { out[0] = x0 + tx * s; out[1] = z0 + tz * s; out[2] = tx; out[3] = tz; return out; } };
  };
  const roadPl = makeLine(-200, 10, 200, 10);
  const roadEdge = { i: 1, r: { id: 'r1', w: 7 }, pl: roadPl, lanes: [roadPl], yat: () => 0, out: [], veh: [[]], _vehCnt: 1, midX: 0, midZ: 10 };
  const paxInCar = { id: 1, active: true, st: 'in_vehicle', x: 20, y: 0, z: 10, mv: 0 };
  const pedNear = { id: 2, active: true, st: 'walk', x: -30, y: 0, z: 15, mv: 1 };
  const pedFar = { id: 3, active: true, st: 'walk', x: 400, y: 0, z: 0, mv: 1 };
  const paxOnTrain = { id: 4, active: true, st: 'riding_rail', x: 0, y: 5, z: -20, mv: 0 };
  const movVeh = { uid: 101, type: 'car', e: roadEdge, lane: 0, s: 220, lat: 0, v: 8, passengerId: 1 };
  roadEdge.veh[0].push(movVeh);
  const parkVeh = { kind: 'car', x: 35, y: 0, z: -25, ry: 0 };
  const railPl = makeLine(-300, -20, 300, -20);
  const train = {
    id: 'krl-1', c: { pl: railPl, yAt: () => 4 }, h: 320, dir: 1, nCars: 3, carPitch: 20,
    v: 12, acc: 0, doorOpen: 0, dwell: 0, idle: 0, passengers: new Set([4]),
  };
  const cfdBikeNear = { e: roadEdge, s: 210, lat: 1, _down: false };
  const cfdBikeFar = { e: roadEdge, s: 390, lat: 1, _down: false };
  const shrubClears = [];
  const signUnit = { kind: 'sign', vCnt: 3, p: [0, 0, 0, 1, 0, 0, 0, 2, 0] };
  const giantUnit = { kind: 'gapura', vCnt: 3, p: [0, 0, 0, 30, 0, 0, 0, 25, 0] };
  const propGeo = new THREE.BufferGeometry();
  propGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18), 3));
  const propEntry = { bm: { name: 'cell' }, cx: 0, cz: 0, mesh: { geometry: propGeo }, qBuf: new Float32Array([18, 0, 12, 0, 1, 1, 1, 0, 0, 0, 85, 0, -10, 0, 1, 1, 1, 0, 0, 0]) };
  const attachmentNear = { id: 'att-1', kind: 'ac', fid: 5, x: 15, y: 12, z: 5, w: 2, h: 1, tx: 1, tz: 0, broken: false, setBroken(v) { this.broken = v; } };
  const attachmentFar = { id: 'att-2', kind: 'ac', fid: 6, x: 350, y: 12, z: 0, w: 2, h: 1, tx: 1, tz: 0, broken: false, setBroken(v) { this.broken = v; } };
  let apillCutFn = null;
  const ctx = {
    resources: res, scene: new THREE.Scene(), CFG: { mobileLite: false },
    SX0: -1000, SX1: 1000, SZ0: -1000, SZ1: 1000,
    getGroundY: () => 0, analyticalPicker: { setSupportedHeight() {} },
    VEH: [movVeh], TRAINS: Object.assign([train], { NCAR: 3, PITCH: 20 }),
    CFD_BIKES: [cfdBikeNear, cfdBikeFar], EDGE_TILES: [],
    state: { PEDS: [null, paxInCar, pedNear, pedFar, paxOnTrain] },
    WORLD_ANCHORS: { parkedVehicles: [parkVeh] },
    trafficHazards: { parkedGrid: () => null, release() {}, forecourt: [], chooseNext: () => null, wreck() {}, reset() {} },
    damageAttachments: [attachmentNear, attachmentFar],
    apillRegistry: { syncGroundCuts(fn) { apillCutFn = fn; } },
    streetStreamer: {
      visitFurniture(cx, cz, r, cb) {
        if (Math.hypot(18 - cx, 12 - cz) <= r) cb(propEntry, signUnit, 0, 0, Math.hypot(18 - cx, 12 - cz));
        if (Math.hypot(85 - cx, -10 - cz) <= r) cb(propEntry, giantUnit, 1, 3, Math.hypot(85 - cx, -10 - cz));
      },
      reserveMotion() {}, releaseFurniture() {},
      clearShrubsIn(x, z, r) { shrubClears.push({ x, z, r }); },
      clearShrubZones() { shrubClears.length = 0; },
    },
    TREES: [[25, 0, 0, 0, 0, 0, 0]],
    TREE_TILES: [{ minX: -100, maxX: 100, minZ: -100, maxZ: 100, wind: new Map([['b', { slots: [0, 0], mesh: { geometry: new THREE.BufferGeometry() } }]]) }],
  };
  const sim = createSimulation(ctx);
  sim.terrain = { blocked: () => false, heightAt: () => 0, waterAt: () => false };
  const mob = createMobility(ctx, sim);
  const props = createProps(ctx, sim);
  const deb = await createDebris(ctx, sim, { lazyPhysics: true });
  const mp = createMultiphysics(ctx, sim);
  sim.install('mobility', mob);
  sim.install('props', props);
  sim.install('debris', deb);
  sim.install('multiphysics', mp);
  sim.install('apillMock', { onRiftPinchOff: () => ctx.apillRegistry.syncGroundCuts((x, z) => sim.clearedRifts.some(c => (x - c.x) ** 2 + (z - c.z) ** 2 <= c.r2)) });

  // Spawn debris (active near + active airborne within 1.6x + far) and fire rift prop impact (oversized gapura -> pulledProps)
  deb.spawn({ x: 10, y: 1, z: 0, sx: 1, sy: 1, sz: 1, vx: 0, vy: 2, vz: 0, color: 0x555555, material: 'rock', seed: 1 });
  deb.spawn({ x: 150, y: 14, z: 0, sx: 1, sy: 1, sz: 1, vx: 0, vy: 2, vz: 0, color: 0x555555, material: 'rock', seed: 2 });
  deb.spawn({ x: 380, y: 1, z: 0, sx: 1, sy: 1, sz: 1, vx: 0, vy: 2, vz: 0, color: 0x555555, material: 'rock', seed: 3 });
  // Active gravity well pulls oversized props (>18 m), non-bases props, & train cars inward
  sim.gravityWells.push({ id: 'rift:9', active: true, x: 0, z: 0, groundY: 0, Rx: 44, Ry: 26, pullRadius: 160, strength: 1.5, spinSign: 1 });
  props.impact({ riftId: 9, id: 9, implode: true, x: 0, y: 0, z: 0, time: 0, reach: 140, crater: 44, domeRx: 44, speed: 9999, strength: 1.5, seed: 7 });
  sim.time = 1.25;
  props.step(1 / 60);
  assert.ok(props.stats().pulled >= 1, 'oversized gapura (>18 m) must enter pulledProps fallback on rift impact');
  assert.ok(sim.ledger.props.has('cell:0:0:0'), 'non-bases prop kind "sign" must be targeted by rift impact');
  mob.step(1 / 60);
  assert.ok(train._wreck && train._wreck.cars?.some(c => c?.pulled), 'live gravity well must capture and pull surface/elevated train cars');

  // Pinch-off clears everything inside clearR = 123.2 m (and airborne up to 1.6x) while sparing far entities
  sim.gravityWells.length = 0;
  sim.onRiftPinchOff({ id: 9, x: 0, y: 0, z: 0, Rx: 44, Ry: 26, crater: 44, reach: 150, clearR: 123.2, strength: 1, seed: 7 });
  assert.equal(sim.clearedRifts.length, 1);
  assert.equal(movVeh._wreck?.absorbed, true, 'moving vehicle inside clearR must be absorbed');
  assert.equal(parkVeh._wreck?.absorbed, true, 'parked vehicle inside clearR must be absorbed');
  assert.equal(paxInCar._absorbedByVoid, true, 'passenger inside absorbed vehicle must be absorbed');
  assert.equal(pedNear._absorbedByVoid, true, 'pedestrian inside clearR must be absorbed');
  assert.ok(!pedFar._absorbedByVoid, 'pedestrian outside clearR must survive');
  assert.equal(paxOnTrain._absorbedByVoid, true, 'passenger on absorbed train must be absorbed');
  assert.ok(train._wreck.cars.filter(c => c?.absorbed).length >= 2, 'train cars inside clearR must be absorbed');
  assert.equal(cfdBikeNear._absorbedByVoid, true, 'CFD bike inside clearR must be absorbed');
  assert.ok(!cfdBikeFar._absorbedByVoid, 'CFD bike outside clearR must survive');
  assert.equal(sim.ledger.props.get('cell:0:0:0')?.hidden, true, 'non-bases prop inside clearR must be hidden');
  assert.equal(sim.ledger.props.get('cell:0:0:1')?.hidden, true, 'oversized gapura prop inside clearR must be hidden');
  assert.equal(props.stats().pulled, 0, 'no pulledProps may remain hovering after pinch-off');
  assert.equal(attachmentNear.broken, true, 'rooftop attachment inside clearR must be broken');
  assert.equal(attachmentFar.broken, false, 'rooftop attachment outside clearR must survive');
  assert.equal(shrubClears.length, 1, 'streetStreamer.clearShrubsIn must run on pinch-off');
  assert.equal(deb.stats().active, 1, 'near + airborne debris must be cleared, keeping only far debris');
  assert.equal(apillCutFn?.(90, 0), true, 'APILL cut must extend to clearR');
  assert.equal(apillCutFn?.(300, 0), false, 'APILL outside clearR must remain');

  // Monas rooted pedestal stays preserved by solve() and structures.onRiftPinchOff
  const vegSrc = await readFile(new URL('../src/disaster/vegetation.js', import.meta.url), 'utf8');
  assert.ok(vegSrc.includes('impact, airburst, shake, onRiftPinchOff, step'), 'vegetation must export onRiftPinchOff');
  const strSrc = await readFile(new URL('../src/disaster/structures.js', import.meta.url), 'utf8');
  assert.ok(strSrc.includes('function onRiftPinchOff(') && strSrc.includes('arch?.ground') && strSrc.includes('impact, airburst, onRiftPinchOff'), 'structures must export onRiftPinchOff and preserve arch.ground/rooted pedestals');
  const dvSrc = await readFile(new URL('../src/disaster/damage-view.js', import.meta.url), 'utf8');
  assert.ok(dvSrc.includes('_seenRifts'), 'damage-view blasts() must deduplicate by riftId');
  const tplSrc = await readFile(new URL('../src/sim/trains-peds-life.js', import.meta.url), 'utf8');
  assert.ok(tplSrc.includes('if (p._absorbedByVoid) { p._visSnap = false; continue; }') && tplSrc.includes('if (b._absorbedByVoid) continue;') && tplSrc.includes('clearedRifts'), 'trains-peds-life must skip absorbed peds/bikes and clearedRift extraPeds');
  const sfSrc = await readFile(new URL('../src/world/streetscape/street-furniture.js', import.meta.url), 'utf8');
  assert.ok(sfSrc.includes('clearShrubsIn') && sfSrc.includes('clearShrubZones'), 'street-furniture must expose shrub clear API');
  const dgSrc = await readFile(new URL('../src/disaster/damage-gpu.js', import.meta.url), 'utf8');
  assert.ok(dgSrc.includes('if (_isImplode && aTreePulse.w > -500.0)') && dgSrc.includes('if (r <= _rRx * 2.82)') && !dgSrc.includes('smoothstep(_rRx * 2.75, _rRx * 3.15'), 'TREE_BLAST_VERT must skip CPU-pulled trees and never pull the 2.8..3.15 outer halo over the crater');
  const csSrc = await readFile(new URL('../src/disaster/crater-shader.js', import.meta.url), 'utf8');
  assert.ok(csSrc.includes('aTreePulse.w <= -500.0 ? 0.0'), 'SEISMIC_VERT must skip voidTidalDeform on flying/swallowed TREE_VOID_PULL trees');
  const twSrc2 = await readFile(new URL('../src/world/vegetation/tree-wind.js', import.meta.url), 'utf8');
  assert.ok(twSrc2.includes('clamp(length(aTreePulse.xy), 0.4, 8.0)') && twSrc2.includes('float _vSwirl = 0.0;') && twSrc2.includes('else if (_vAge > 0.25)'), 'tree-wind must uncap pullGMul speed, apply uVoidParam swirl, and hide stale un-found pulled trees');

  sim.reset();
  assert.equal(sim.clearedRifts.length, 0);
  assert.equal(shrubClears.length, 0);
  assert.equal(cfdBikeNear._absorbedByVoid, false);
  propGeo.dispose();
  deb.dispose();
  mp.dispose();
  res.dispose?.();
});

test('v22 Progressive motor-failure & rigid articulation toppling: decoupled gains, locked joints, feasibility, Titan, simultaneous pack, and dense urban/slope', async () => {
  const { readFile } = await import('node:fs/promises');
  assert.deepEqual(DEATH_VARIANTS, ['LATERAL_TOPPLING', 'FORWARD_TOPPLING', 'BACKWARD_TOPPLING']);
  assert.deepEqual(DEATH_STAGES, [
    'MOTOR_DYSFUNCTION', 'FAILED_RECOVERY', 'CRITICAL_INSTABILITY',
    'IRREVERSIBLE_TOPPLING', 'IMPACT_SETTLING', 'DEAD',
  ]);
  const bendAngle = (a, b, c) => {
    const ux = a.x - b.x, uy = a.y - b.y, uz = a.z - b.z;
    const vx = c.x - b.x, vy = c.y - b.y, vz = c.z - b.z;
    return Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy + uz * vz) / (Math.hypot(ux, uy, uz) * Math.hypot(vx, vy, vz)))));
  };

  // 1) Decoupled control channels + independent geometric knee/hock angle lock + zero ground penetration across all 3 archetypes & Titan (450 m)
  const cases = [
    ['colossus', 'LATERAL_TOPPLING', 501],
    ['colossus', 'FORWARD_TOPPLING', 502],
    ['colossus', 'BACKWARD_TOPPLING', 503],
    ['titan', 'LATERAL_TOPPLING', 601],
    ['titan', 'FORWARD_TOPPLING', 602],
    ['titan', 'BACKWARD_TOPPLING', 603],
  ];
  for (const [kind, variant, seed] of cases) {
    const cues = [];
    let sweeps = 0, impacts = 0, settled = 0;
    const rig = createTripodEntity({ ...ALIEN_PROFILES[kind], lifetime: 26, deathVariant: variant }, { x: 0, y: 0, z: 0 }, seed, 0, {
      groundAt: () => 0, queryBuildings: () => [], inside: () => true, isRiftVoid: () => false,
      onDeathAudioCue: (_st, cue) => cues.push(cue),
      onLegSweep: (st) => { if (st.deathStage === 'IRREVERSIBLE_TOPPLING') sweeps++; },
      onDeathImpact: () => { impacts++; },
      onDeathSettled: () => { settled++; },
    });
    let lockRef = null, maxKneeDrift = 0, maxHockDrift = 0, minPelvisY = Infinity;
    let sawZeroMotorInTopple = false, sawHighStiffInTopple = false, prevMotor = 1.0, prevBal = 1.0;
    let motorNonInc = true, balNonInc = true, minJointY = Infinity;
    let toppleTicks = 0, preTiltMax = 0, sawAirborneRigidLeg = false;
    for (let t = 0; t < 8400 && !rig.state.dead; t++) {
      rig.step(1 / 60);
      const st = rig.state;
      if (st.phase !== 'DYING' && st.phase !== 'DEAD') continue;
      assert.ok(Number.isFinite(st.pelvis.x + st.pelvis.y + st.pelvis.z + st.roll + st.pitch + st.yaw), `${kind}/${variant}: finite pose`);
      const dc = st.deathControl;
      if (dc.motorTorqueK > prevMotor + 1e-6) motorNonInc = false;
      if (dc.balanceGainK > prevBal + 1e-6) balNonInc = false;
      prevMotor = dc.motorTorqueK;
      prevBal = dc.balanceGainK;
      assert.ok(dc.jointStiffnessK >= 1.0, `${kind}/${variant}: structural stiffness must never drop below 1.0 (got ${dc.jointStiffnessK})`);
      if (st.deathStage === 'MOTOR_DYSFUNCTION' || st.deathStage === 'FAILED_RECOVERY') {
        preTiltMax = Math.max(preTiltMax, st.deathAngle);
      }
      if (st.deathStage === 'IRREVERSIBLE_TOPPLING') {
        toppleTicks++;
        if (dc.motorTorqueK === 0 && dc.balanceGainK === 0) sawZeroMotorInTopple = true;
        if (dc.jointStiffnessK >= 1.8 && dc.jointLocked) sawHighStiffInTopple = true;
        for (let i = 0; i < 3; i++) {
          if (!st.legs[i].anchored && st.legs[i].joints.j3.y > 12 * st.scaleK / 5) sawAirborneRigidLeg = true;
        }
      }
      if (st.deathStage === 'IRREVERSIBLE_TOPPLING' || st.deathStage === 'IMPACT_SETTLING' || st.deathStage === 'DEAD') {
        if (!lockRef) {
          lockRef = st.legs.map(L => ({
            k: bendAngle(L.joints.j0, L.joints.j1, L.joints.j2),
            h: bendAngle(L.joints.j1, L.joints.j2, L.joints.j3),
          }));
        } else {
          for (let i = 0; i < 3; i++) {
            const L = st.legs[i];
            maxKneeDrift = Math.max(maxKneeDrift, Math.abs(bendAngle(L.joints.j0, L.joints.j1, L.joints.j2) - lockRef[i].k));
            maxHockDrift = Math.max(maxHockDrift, Math.abs(bendAngle(L.joints.j1, L.joints.j2, L.joints.j3) - lockRef[i].h));
          }
        }
        minPelvisY = Math.min(minPelvisY, st.pelvis.y);
        for (let i = 0; i < 3; i++) {
          const { j1, j2, j3 } = st.legs[i].joints;
          minJointY = Math.min(minJointY, j1.y, j2.y, j3.y);
        }
      }
    }
    assert.equal(rig.state.dead, true, `${kind}/${variant}: must finish dying`);
    assert.deepEqual(rig.state.deathStagesSeen, [...DEATH_STAGES], `${kind}/${variant}: exact 5 stages + DEAD`);
    assert.equal(impacts, 1, `${kind}/${variant}: single onDeathImpact`);
    assert.equal(settled, 1, `${kind}/${variant}: single onDeathSettled`);
    assert.ok(motorNonInc && balNonInc, `${kind}/${variant}: motorTorqueK & balanceGainK must decay monotonically`);
    assert.ok(sawZeroMotorInTopple && sawHighStiffInTopple, `${kind}/${variant}: motor=0 & locked high stiffness in IRREVERSIBLE_TOPPLING`);
    assert.ok(maxKneeDrift < 1e-4 && maxHockDrift < 1e-4, `${kind}/${variant}: zero knee/hock buckling (k=${maxKneeDrift.toExponential(2)}, h=${maxHockDrift.toExponential(2)})`);
    assert.ok(rig.state.metrics.maxSegLenErr < 1e-3, `${kind}/${variant}: exact L1/L2/L3 (err=${rig.state.metrics.maxSegLenErr})`);
    assert.ok(minPelvisY >= 2.25 * rig.state.scaleK && minJointY >= 0.30 * rig.state.scaleK, `${kind}/${variant}: zero ground penetration (pel=${minPelvisY.toFixed(2)}, j=${minJointY.toFixed(2)})`);
    const maxDeadLY = Math.max(...rig.state.legs.flatMap(L => [L.joints.j1.y, L.joints.j2.y, L.joints.j3.y]));
    assert.ok(maxDeadLY <= 24 * (rig.state.H / 200), `${kind}/${variant}: dead rigid legs must settle onto terrain (${maxDeadLY.toFixed(1)} m)`);
    assert.ok(toppleTicks >= 40, `${kind}/${variant}: non-instant rigid topple (${toppleTicks} ticks)`);
    assert.ok(sawAirborneRigidLeg, `${kind}/${variant}: uphill leg must lift cleanly off ground during topple`);
    assert.ok(sweeps > 0, `${kind}/${variant}: toppling rigid legs must emit onLegSweep`);
    assert.ok(cues.includes('strain') && cues.includes('seize') && cues.includes('settle'), `${kind}/${variant}: staged mechanical audio cues (got ${cues.join(',')})`);
    assert.equal(rig.state.coreGlow, 0, `${kind}/${variant}: core blacked out on DEAD`);
  }

  // 2) Feasibility-driven selection: steep downhill slope biases downhill; slab boundary prevents falling out of world
  const slopeY = (x, _z) => -x * 0.24; // steep downhill toward +X
  let downhillHits = 0;
  for (let s = 1; s <= 12; s++) {
    const rig = createTripodEntity({ ...ALIEN_PROFILES.colossus, lifetime: 20 }, { x: 0, y: 0, z: 0 }, 900 + s * 17, 0, {
      groundAt: slopeY, queryBuildings: () => [], inside: () => true, isRiftVoid: () => false,
    });
    for (let t = 0; t < 4200 && rig.state.phase !== 'DYING'; t++) rig.step(1 / 60);
    assert.equal(rig.state.phase, 'DYING');
    if (rig.state.deathFallDir.x > 0.25) downhillHits++;
  }
  assert.ok(downhillHits >= 9, `steep +X downhill slope must strongly bias fall direction downhill (${downhillHits}/12)`);

  // Slab edge at x = +120: tripod near right boundary must NOT fall off toward +X
  const edgeInside = (x, z) => x >= -1200 && x <= 120 && z >= -1200 && z <= 1200;
  const edgeClamp = (x, z, m = 0) => ({ x: Math.max(-1200 + m, Math.min(120 - m, x)), z: Math.max(-1200 + m, Math.min(1200 - m, z)) });
  const edgeRig = createTripodEntity({ ...ALIEN_PROFILES.colossus, lifetime: 20 }, { x: 20, y: 0, z: 0 }, 3141, 0, {
    groundAt: () => 0, queryBuildings: () => [], inside: edgeInside, clampInside: edgeClamp, isRiftVoid: () => false,
  });
  for (let t = 0; t < 6000 && !edgeRig.state.dead; t++) edgeRig.step(1 / 60);
  assert.equal(edgeRig.state.dead, true, 'edge tripod must finish dying');
  assert.ok(edgeInside(edgeRig.state.pelvis.x, edgeRig.state.pelvis.z), 'dead pelvis must remain inside slab');

  // 3) Simultaneous Class III Titan Incursion: 3 units dying concurrently produce 3 distinct archetypes & impact poses
  const incRes = createResourceRegistry();
  const incCtx = {
    resources: incRes, CFG: { mobileLite: false }, U: {}, getGroundY: () => 0,
    analyticalPicker: { setSupportedHeight() {}, buildingsInBox: () => [] },
    inRing: () => false, waterSurfaces: [], fountainBasins: [],
  };
  const incSim = createSimulation(incCtx);
  const inc = createAlienIncursion(incCtx, incSim);
  inc.trigger({ ...ALIEN_PROFILES.incursion, lifetime: 28, lifeLimit: 28 }, { x: 0, z: 0 }, 2027, 0);
  for (let t = 0; t < 9600; t++) {
    incSim.time += 1 / 60;
    inc.step(1 / 60);
    if (inc.units.every(u => u.rig.state.dead)) break;
  }
  assert.equal(inc.units.length, 3);
  assert.ok(inc.units.every(u => u.rig.state.dead), 'all 3 Titan Incursion units must complete rigid death');
  const finalVariants = new Set(inc.units.map(u => u.rig.state.deathVariant));
  assert.equal(finalVariants.size, 3, `Titan Incursion must execute all 3 distinct death archetypes (got ${[...finalVariants].join(',')})`);
  const angles = inc.units.map(u => `${u.rig.state.deathVariant}:${u.rig.state.roll.toFixed(2)}:${u.rig.state.pitch.toFixed(2)}`);
  assert.equal(new Set(angles).size, 3, 'simultaneous pack deaths must not produce identical poses');
  inc.dispose?.();
  incRes.dispose?.();

  // 4) Dense urban environment: falling tripod triggers sweeps/impacts cleanly on uneven slope with zero NaN or penetration
  const blds = [];
  for (let gx = -4; gx <= 4; gx++) {
    for (let gz = -4; gz <= 4; gz++) {
      blds.push({ id: `b_${gx}_${gz}`, x: gx * 55, z: gz * 55, x0: gx * 55 - 16, x1: gx * 55 + 16, z0: gz * 55 - 16, z1: gz * 55 + 16, y0: 0, y1: 28 + ((Math.abs(gx * 7 + gz * 13)) % 5) * 18 });
    }
  }
  const urbY = (x, z) => 3.5 * Math.cos(x * 0.015) * Math.sin(z * 0.015);
  const urbRig = createTripodEntity({ ...ALIEN_PROFILES.colossus, lifetime: 22 }, { x: 0, y: 0, z: 0 }, 8080, 0, {
    groundAt: urbY,
    queryBuildings: (qx, qz, r) => blds.filter(b => b.x1 >= qx - r && b.x0 <= qx + r && b.z1 >= qz - r && b.z0 <= qz + r),
    inside: () => true, isRiftVoid: () => false,
  });
  for (let t = 0; t < 6000 && !urbRig.state.dead; t++) urbRig.step(1 / 60);
  assert.equal(urbRig.state.dead, true, 'dense urban tripod must complete death');
  assert.ok(urbRig.state.metrics.maxSegLenErr < 1e-3);
  assert.ok((urbRig.state.metrics.maxDeathKneeErr || 0) < 1e-4 && (urbRig.state.metrics.maxDeathHockErr || 0) < 1e-4);
  for (let i = 0; i < 3; i++) {
    for (const j of [urbRig.state.legs[i].joints.j1, urbRig.state.legs[i].joints.j2, urbRig.state.legs[i].joints.j3]) {
      assert.ok(j.y >= urbY(j.x, j.z) + 0.25 * urbRig.state.scaleK, `urban dead joint above terrain`);
    }
  }

  // 5) Rapier multiphysics keeps structural stiffness high (never ragdoll kpJ=12) during rigid collapse
  const mpSrc = await readFile(new URL('../src/disaster/multiphysics.js', import.meta.url), 'utf8');
  assert.ok(!mpSrc.includes('dyingChain ? 12') && mpSrc.includes('dyingRigid') && mpSrc.includes('setMotorMaxForce'), 'multiphysics must decouple motor torque and keep rigid structural stiffness high during collapse');
});

test('v23 Emergence soil color stability (no brown-to-white snap) and hollow pressure-driven head death smoke', async () => {
  const { readFile } = await import('node:fs/promises');
  resetAlienTuning();
  assert.equal(ALIEN_TUNING_DEFAULTS.deathSmokeGain, 0.82);
  assert.equal(ALIEN_TUNING_DEFAULTS.deathSmokeOpacity, 0.38);
  assert.equal(ALIEN_TUNING_DEFAULTS.deathSmokeJetSpeed, 1.85);

  // 1) Emergence stride slot locks to warm brown soil (#8b7258); water fountain / concrete steps never turn it white (#c9cdd0)
  const mfRes = createResourceRegistry();
  const mfCtx = {
    resources: mfRes, CFG: { mobileLite: false },
    renderer: { capabilities: { isWebGL2: true }, extensions: { has: () => true } },
    GRADE: { uniforms: { tMeteorVol: { value: null }, uMeteorFieldCount: { value: 0 } } },
    getGroundY: () => 0,
  };
  const mfSim = { time: 5, query: () => [], ledger: { entities: new Map() } };
  const mf = createMeteorField(mfCtx, mfSim, mfRes.createScope('v23-mf'), () => {});
  mf.injectBurst({ x: 0, y: 2, z: 0, r: 16, fine: 2.0, coarse: 1.5, soot: 0.6, dur: 2, material: 'soil', emergence: true, H: 200, time: 5 });
  const slot0 = mf.debug().slots.find(Boolean);
  assert.equal(slot0.surfaceTargetHex, '#8b7258', 'emergence must initialize to earthy brown soil');
  mfSim.time = 7;
  mf.footContact({ x: 20, y: 0, z: 10, bodyX: 0, bodyZ: 0, padR: 8, H: 200, loadK: 0.8, vy: -8, material: 'water', time: 7 });
  assert.equal(slot0.surfaceTargetHex, '#8b7258', 'water step during emergence must never tint slot white');
  mf.footContact({ x: -20, y: 0, z: 10, bodyX: 0, bodyZ: 0, padR: 8, H: 200, loadK: 0.8, vy: -8, material: 'concrete', time: 7 });
  assert.equal(slot0.surfaceTargetHex, '#8b7258', 'concrete step during emergence lock must keep brown soil tint');
  // Even after emergence lock expires, water splashes must never overwrite dust albedo to #c9cdd0
  mfSim.time = 25;
  mf.footContact({ x: 25, y: 0, z: 0, bodyX: 0, bodyZ: 0, padR: 8, H: 200, loadK: 0.8, vy: -8, material: 'water', time: 25 });
  assert.equal(slot0.surfaceTargetHex, '#8b7258', 'water step must never paint dust slot white even after emergence');
  mf.footContact({ x: 30, y: 0, z: 0, bodyX: 0, bodyZ: 0, padR: 8, H: 200, loadK: 0.8, vy: -8, material: 'asphalt', time: 25 });
  assert.equal(slot0.surfaceTargetHex, '#625f5b', 'asphalt step after emergence lock updates target for smooth EMA blend');

  // 2) Hollow wall-jet flag maps cleanly to kind === 2 in strideSourcesAt (suppresses corePuff in ADVECT_STATE)
  const pool = createStridePool();
  strideIngest(pool, { x: 10, z: -5, padR: 28, loadK: 1, vy: -14, material: 'soil', hollow: true, priority: true, aftermath: true, seed: 3 }, 1, 0, 140, 5, 1);
  strideIngest(pool, { x: 50, z: 0, padR: 8, loadK: 0.8, vy: -6, material: 'soil', seed: 4 }, 1, 0, 80, 5, 1);
  const out = Array.from({ length: 8 }, () => ({}));
  assert.equal(strideSourcesAt(pool, 1.2, 10, 0, -5, out), 2);
  assert.equal(out[0].kind, 2, 'hollow death wall-jet must emit kind=2 (zero corePuff)');
  assert.equal(out[1].kind, 1, 'normal footstep wall-jet must remain kind=1');

  // 3) Head-impact death smoke: zero solid plug at head, hollow wall-jets + 6 radial outward collar lobes + impactPush
  const bursts = [], jets = [];
  const dRes = createResourceRegistry();
  const dCtx = {
    resources: dRes, CFG: { mobileLite: false }, U: {}, getGroundY: () => 0,
    analyticalPicker: { setSupportedHeight() {}, buildingsInBox: () => [] },
    inRing: () => false, waterSurfaces: [], fountainBasins: [],
  };
  const dSim = createSimulation(dCtx);
  dSim.effects = {
    injectFluidBurst: b => bursts.push({ ...b, t: dSim.time }),
    footContactFluid: c => jets.push({ ...c, t: dSim.time }),
    footWaterSplash() {},
  };
  const inc = createAlienIncursion(dCtx, dSim);
  inc.trigger({ ...ALIEN_PROFILES.colossus, lifetime: 24, lifeLimit: 24, deathVariant: 'FORWARD_TOPPLING' }, { x: 0, y: 0, z: 0 }, 4242, 0);
  for (let t = 0; t < 6000; t++) {
    dSim.time += 1 / 60;
    inc.step(1 / 60);
    if (inc.units[0]?.rig.state.dead) break;
  }
  const st = inc.units[0].rig.state;
  assert.equal(st.dead, true);
  // Every emergence fluid emission must be tagged emergence:true and soil (never water/white)
  const emergeBursts = bursts.filter(b => b.emergence);
  assert.ok(emergeBursts.length >= 6 && emergeBursts.every(b => b.material === 'soil'), 'all emergence fluid bursts must use brown soil material');
  // Head impact jets: 2 hollow wall-jets (head + pelvis), head jet carries impactPush centered at deathImpactPos
  const deathJets = jets.filter(j => j.aftermath && j.hollow);
  assert.equal(deathJets.length, 2, `expected 2 hollow death wall-jets (got ${deathJets.length})`);
  const push = deathJets[0].impactPush;
  assert.ok(push && push.coreR > 18 && push.strength > 0.5, 'head impact wall-jet must attach outward impactPush');
  assert.ok(Math.hypot(push.x - st.deathImpactPos.x, push.z - st.deathImpactPos.z) < 0.5, 'impactPush must be centered on actual head impact position');
  // 6 collar lobes at head impact time: strictly outside head hollow eye & launching radially outward
  const impactT = deathJets[0].t;
  const collar = bursts.filter(b => b.aftermath && Math.abs(b.t - impactT) < 1e-4 && b.centerX === push.x && b.centerZ === push.z);
  assert.equal(collar.length, 6, `expected 6 radial head-collar lobes (got ${collar.length})`);
  const headR = Math.max(14, st.scaleK * 4.2);
  for (const l of collar) {
    const dx = l.x - push.x, dz = l.z - push.z;
    const dist = Math.hypot(dx, dz);
    assert.ok(dist >= headR * 1.15, `collar lobe must sit outside head hollow eye (${dist.toFixed(1)} < ${(headR * 1.15).toFixed(1)} m)`);
    assert.ok(dx * l.vx + dz * l.vz > 0 && l.vy > 0, 'collar lobe must launch radially outward and upward');
    assert.ok(l.fine < 1.2, `collar lobe density must stay airy (got fine=${l.fine.toFixed(2)})`);
  }
  // No solid helmet plug right on top of (push.x, push.z)
  const plugBursts = bursts.filter(b => b.aftermath && Math.hypot(b.x - push.x, b.z - push.z) < headR * 0.65);
  assert.equal(plugBursts.length, 0, `zero solid death burst should plug head hollow eye (got ${plugBursts.length})`);

  // Verify impactPush stores properly on real createMeteorField aftermath slot
  mfSim.time = 30;
  mf.footContact({ ...deathJets[0], unitId: 99, time: 30 });
  const aftSlot = mf.debug().slots.find(f => f?.unitId === 99);
  assert.ok(aftSlot?.impactPush && aftSlot.impactPush.kickLeft === 1, 'aftermath slot must arm impactPush pressure piston');

  // Shader contract check
  const pmfSrc = await readFile(new URL('../src/post/meteor-field.js', import.meta.url), 'utf8');
  assert.ok(pmfSrc.includes('mix(MD.rgb, MC.rgb, .72)') && pmfSrc.includes('float atmosK = (isStride > .5 && isDeath < .5) ? MD.w * .28 : MD.w;'), 'stride shader must retain warm surface chroma instead of washing out to white skyTint');
  const mfSrc = await readFile(new URL('../src/disaster/meteor-field.js', import.meta.url), 'utf8');
  assert.ok(mfSrc.includes('bool isHollow = C.w > 1.5;') && mfSrc.includes('float corePuff = isHollow ? 0.0 :') && mfSrc.includes('uCtl[s].w < 0.5'), 'fluid solver must suppress corePuff on hollow jets and clear head eye without touching rift aftermath');

  inc.dispose?.();
  dRes.dispose?.();
  mf.reset();
  mfRes.dispose?.();
});
