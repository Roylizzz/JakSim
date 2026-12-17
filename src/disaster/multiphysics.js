import * as THREE from 'three';
import { craterUniforms, VOID_SINK_VERT_GLSL, VOID_SINK_FRAG_GLSL } from './crater-shader.js';
import { evalAnomalySDF } from './alien-vortex.js';
import { ALIEN_TUNING, evalGravityKinematics } from './alien-tuning.js';
import { sweptHitAnomaly } from './ffd-mesh.js';
import { rng } from './random.js';

export const ENTITY_STAGE = Object.freeze({
  INTACT: 0,
  STRAINED: 1,
  DEFORMED: 2,
  FRACTURED: 3,
  DETACHED: 4,
  TRANSPORTED: 5,
  VOID_INTERSECTION: 6,
  ABSORBED: 7,
});

// Shared material constitutive parameters across Alien, Meteor, Quake & Nuclear.
export const MATERIAL_CONSTITUTIVE = Object.freeze({
  concrete:   Object.freeze({ maxBendRad: 0.062, fractureStrain: 0.14, ductility: 0.20, dragK: 0.45, dustYield: 1.35, sootYield: 0.35, density: 2400 }),
  masonry:    Object.freeze({ maxBendRad: 0.052, fractureStrain: 0.11, ductility: 0.15, dragK: 0.52, dustYield: 1.45, sootYield: 0.30, density: 2050 }),
  steel:      Object.freeze({ maxBendRad: 0.245, fractureStrain: 0.34, ductility: 0.78, dragK: 0.38, dustYield: 0.55, sootYield: 0.65, density: 7850 }),
  glass:      Object.freeze({ maxBendRad: 0.018, fractureStrain: 0.04, ductility: 0.04, dragK: 1.15, dustYield: 0.42, sootYield: 0.10, density: 2500 }),
  timber:     Object.freeze({ maxBendRad: 0.165, fractureStrain: 0.22, ductility: 0.48, dragK: 0.85, dustYield: 0.75, sootYield: 0.48, density: 680 }),
  asphalt:    Object.freeze({ maxBendRad: 0.095, fractureStrain: 0.16, ductility: 0.28, dragK: 0.50, dustYield: 0.90, sootYield: 1.15, density: 2300 }),
  soil:       Object.freeze({ maxBendRad: 0.300, fractureStrain: 0.08, ductility: 0.85, dragK: 1.05, dustYield: 1.60, sootYield: 0.25, density: 1750 }),
  vegetation: Object.freeze({ maxBendRad: 0.900, fractureStrain: 0.42, ductility: 0.92, dragK: 1.35, dustYield: 0.35, sootYield: 0.20, density: 720 }),
});

export function constitutiveOf(mat) {
  if (!mat) return MATERIAL_CONSTITUTIVE.concrete;
  const key = String(mat).toLowerCase();
  if (key.includes('steel') || key.includes('metal')) return MATERIAL_CONSTITUTIVE.steel;
  if (key.includes('glass')) return MATERIAL_CONSTITUTIVE.glass;
  if (key.includes('mason') || key.includes('brick')) return MATERIAL_CONSTITUTIVE.masonry;
  if (key.includes('wood') || key.includes('timber')) return MATERIAL_CONSTITUTIVE.timber;
  if (key.includes('asphalt') || key.includes('bitumen')) return MATERIAL_CONSTITUTIVE.asphalt;
  if (key.includes('soil') || key.includes('clay')) return MATERIAL_CONSTITUTIVE.soil;
  if (key.includes('tree') || key.includes('veg')) return MATERIAL_CONSTITUTIVE.vegetation;
  return MATERIAL_CONSTITUTIVE.concrete;
}

const MAX_HEIGHTFIELD_PATCHES = 4;
const HF_N = 17; // 17x17 samples across 64x64 m (4 m spacing, <0.12 ms sync)
const HF_SPAN = 64;
const MAX_HERO_SLABS = 4;
const SLAB_GRID = 5; // 5x5 vertices = 25 particles per hero XPBD slab (<= 64 budget)
const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);

function buildSlabBaseGeo(sx, sz) {
  const geo = new THREE.PlaneGeometry(sx, sz, SLAB_GRID - 1, SLAB_GRID - 1);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/**
 * Coupled Solid-Fluid Multiphysics Coordinator (src/disaster/multiphysics.js).
 * Owns:
 *  - Unified monotonic material-transition ledger (INTACT -> ... -> ABSORBED, 1x commit)
 *  - Shared Rapier 0.21.0 kinematic leg/foot capsules, pooled heightfield patches,
 *    and bounded hero XPBD deformable asphalt peel slabs (<= 4 desktop, 0 mobile)
 *  - Swept mechanical leg-vs-building contact dispatch (never circular bombs!)
 *  - Solid-to-fluid fracture dust/momentum injection + analytical fluid-to-solid drag mirror
 */
export function createMultiphysics(ctx, sim) {
  const scope = ctx.resources.createScope('disaster-multiphysics');
  const lite = !!ctx.CFG?.mobileLite;
  const stages = new Map();
  const absorbed = new Set();
  const legProxies = new Map(); // unitId -> Array<{ body, collider }>
  const hfPatches = [];
  const heroSlabs = [];
  const sweptHits = new Map(); // `${unitId}:${bId}` -> cooldown time
  let hfCursor = 0;

  let slabMat = null;
  let slabDepthMat = null;
  function bindSlabVoidTidal(target, key, radiusM) {
    target.customProgramCacheKey = () => key;
    target.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, craterUniforms(ctx));
      sh.vertexShader = VOID_SINK_VERT_GLSL + 'varying vec3 vSlabW;\n' + sh.vertexShader.replace(
        '#include <project_vertex>', `#include <project_vertex>
        vSlabW = (modelMatrix * vec4(transformed, 1.0)).xyz;
        if (uVoidCount > 0 && uVoidCfg.x > 0.5 && uVoidCfg.w > 0.001) {
          vSlabW = voidTidalDeform(vSlabW, modelMatrix[3].xyz, ${radiusM.toFixed(1)}, 1.0);
          mvPosition = viewMatrix * vec4(vSlabW, 1.0);
          gl_Position = projectionMatrix * mvPosition;
        }`
      );
      sh.fragmentShader = VOID_SINK_FRAG_GLSL + 'varying vec3 vSlabW;\n' + sh.fragmentShader.replace(
        /void\s+main\s*\(\s*\)\s*\{/, '$&\nif (inVoidDome(vSlabW) || outOfSlab(vSlabW)) discard;'
      );
    };
  }
  function getSlabMaterial() {
    if (slabMat) return slabMat;
    slabMat = scope.trackMaterial(new THREE.MeshStandardMaterial({
      color: 0x26262a, roughness: 0.92, metalness: 0.05, side: THREE.DoubleSide, flatShading: true,
    }));
    bindSlabVoidTidal(slabMat, 'disaster-asphalt-slab', 9.0);
    slabDepthMat = scope.trackMaterial(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
    bindSlabVoidTidal(slabDepthMat, 'disaster-asphalt-slab-depth', 9.0);
    return slabMat;
  }

  let boundWorld = null;
  function rapier() {
    const res = sim.debris?.getPhysicsWorld?.() || { R: null, world: null };
    if (boundWorld && res.world !== boundWorld) {
      legProxies.clear();
      hfPatches.length = 0;
      hfCursor = 0;
      for (let i = 0; i < heroSlabs.length; i++) heroSlabs[i].softBody = null;
    }
    boundWorld = res.world;
    return res;
  }

  function stageOf(id) {
    return stages.get(id) ?? ENTITY_STAGE.INTACT;
  }

  function transition(id, nextStage, meta = null) {
    const cur = stages.get(id) ?? ENTITY_STAGE.INTACT;
    if (nextStage <= cur) return false;
    stages.set(id, nextStage);
    if (nextStage === ENTITY_STAGE.FRACTURED && meta) {
      emitFractureBurst(meta.x, meta.y, meta.z, meta.vx || 0, meta.vy || 0, meta.vz || 0, meta.material || 'concrete', meta.scale || 10);
    }
    if (nextStage === ENTITY_STAGE.ABSORBED) {
      if (absorbed.has(id)) return false;
      absorbed.add(id);
      meta?.well?.notifyGulp?.(meta.massNorm ?? 0.24);
      const rec = sim.ledger?.entities?.get(id);
      if (rec) {
        // Keep rooted monument/statue stumps anchored in the ledger to match the GPU cut.
        const rooted = rec.state < 4 && rec.entity && rec.cutY > rec.entity.y0 + 0.01
          && (rec.arch?.root > 0 || rec.arch?.kind === 'statue');
        if (!rooted) {
          rec.absorbed = true;
          rec.state = 4;
          if (rec.entity) rec.cutY = Math.min(rec.cutY ?? rec.entity.y0, rec.entity.y0 - 0.5);
        }
      }
    }
    return true;
  }

  // Exact 1x solid-to-fluid fracture mass & momentum release (slab-clamped & restrained smoke size)
  function emitFractureBurst(x, y, z, vx, vy, vz, material = 'concrete', scaleM = 10) {
    if (!Number.isFinite(x + y + z)) return;
    if (sim.inside && !sim.inside(x, z)) return;
    const c = constitutiveOf(material);
    const r = clamp(scaleM * 0.34, 1.8, 8.5);
    sim.effects?.injectFluidBurst?.({
      x, y, z, vx, vy, vz, r,
      fine: c.dustYield * 0.72,
      coarse: c.dustYield * 0.45,
      soot: c.sootYield * 0.55,
      material: material && material !== 'water' ? material : 'soil',
      time: sim.time,
    });
  }

  // Analytical mirror of the active 3D inward + vortex fluid convergence velocity for solid drag coupling
  function evalFluidEntrainment(x, y, z, out) {
    out.vx = 0; out.vy = 0; out.vz = 0; out.active = false;
    const wells = sim.gravityWells;
    if (!wells?.length) return out;
    for (let i = 0; i < wells.length; i++) {
      const w = wells[i];
      if (!w.active || !(w.strength > 0.01)) continue;
      const rx = w.x - x, rz = w.z - z;
      const dH = Math.hypot(rx, rz);
      const maxR = (w.pullRadius || 160) * 1.05;
      if (dH > maxR || dH < 0.5) continue;
      const inv = 1 / dH;
      const ux = rx * inv, uz = rz * inv;
      const sw = w.spinSign ?? 1;
      const tx = -uz * sw, tz = ux * sw;
      const Rx = Math.max(4, w.Rx || w.horizonR || 14);
      const Ry = Math.max(4, w.Ry || Rx * 0.75);
      const froudeK = Math.sqrt(Math.max(1, Rx / 13.5));
      const fall = Math.max(0, 1 - dH / maxR);
      const vRad = 44 * w.strength * froudeK * (fall ** 0.85) / (1 + (dH / (Rx * 2.4)) ** 1.2);
      const vSwirl = 34 * w.strength * froudeK * Math.exp(-dH / Math.max(24, Rx * 3.4));
      const baseY = w.baseY ?? w.groundY ?? 0;
      const targetY = baseY + Ry * 0.42;
      const vY = clamp((targetY - y) * 0.55 + (dH < Rx * 2.8 ? 8.5 * w.strength : 0), -18, 28);
      out.vx += ux * vRad + tx * vSwirl;
      out.vy += vY * fall;
      out.vz += uz * vRad + tz * vSwirl;
      out.active = true;
    }
    return out;
  }

  // Real Rapier 0.21.0 articulated tripod twin (1 dynamic pelvis + 3x4 leg links + 12 motorized RevoluteImpulseJoints
  // with angle limits & AccelerationBased PD motors + 3 toggled spherical ground-anchor joints).
  // Collision group 0x0004 collides with default debris/world (0x0001) and NEVER self-collides between limbs.
  const TRIPOD_COLLISION_GROUPS = (0x0004 << 16) | 0x0001;
  const _qTmp = new THREE.Quaternion();
  const _qPel = new THREE.Quaternion();
  const _qCur = new THREE.Quaternion();
  const _qErr = new THREE.Quaternion();
  const _qAz = new THREE.Quaternion();
  const _eulTmp = new THREE.Euler(0, 0, 0, 'YXZ');
  const _mBasis = new THREE.Matrix4();
  const _vDir = new THREE.Vector3();
  const _vPitch = new THREE.Vector3();
  const _vOut = new THREE.Vector3();
  const _vCol0 = new THREE.Vector3();
  const _vCol2 = new THREE.Vector3();
  const _vUp = new THREE.Vector3(0, 1, 0);
  const _LEG_ANGLES = [Math.PI / 3, -Math.PI / 3, Math.PI];

  function syncTripodColliders(unitId, st) {
    const { R, world } = rapier();
    if (!R || !world || !st || st.submerged) return;
    let rig = legProxies.get(unitId);
    const scaleK = st.scaleK || 1;
    const H = st.H || 200;
    const radLeg = Math.max(1.2, 0.72 * scaleK);
    const padR = st.spec?.footPadR || 12;
    const hipR = 1.56 * scaleK;
    const [L1, L2, L3] = st.legLens || [H * 0.316, H * 0.37, H * 0.194];
    const timeScale = Math.sqrt(Math.max(1, H / 200));

    if (!rig) {
      const pelvis = world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(st.pelvis.x, st.pelvis.y, st.pelvis.z)
          .setLinearDamping(4.5)
          .setAngularDamping(6.5)
      );
      world.createCollider(
        R.ColliderDesc.ball(Math.max(4, 2.2 * scaleK)).setDensity(0.08).setRestitution(0.05).setFriction(0.75).setCollisionGroups(TRIPOD_COLLISION_GROUPS),
        pelvis
      );
      // Attach closed helmet & twin cheek weapon-pod colliders directly onto pelvis (keeps total rigid bodies === 16!).
      world.createCollider(
        R.ColliderDesc.ball(Math.max(4.5, 3.6 * scaleK)).setTranslation(0, 6.2 * scaleK, 0.2 * scaleK).setDensity(0.05).setRestitution(0.06).setFriction(0.75).setCollisionGroups(TRIPOD_COLLISION_GROUPS),
        pelvis
      );
      for (const sgn of [-1, 1]) {
        world.createCollider(
          R.ColliderDesc.ball(Math.max(2.0, 1.35 * scaleK)).setTranslation(sgn * 3.3 * scaleK, 4.1 * scaleK, 1.8 * scaleK).setDensity(0.03).setRestitution(0.05).setFriction(0.75).setCollisionGroups(TRIPOD_COLLISION_GROUPS),
          pelvis
        );
      }
      const bodies = [pelvis];
      const joints = [];
      const legs = [];
      const mkRevolute = (a1, a2, axis, bA, bB, minL, maxL) => {
        const j = world.createImpulseJoint(R.JointData.revolute(a1, a2, axis), bA, bB, true);
        j.setLimits(minL, maxL);
        j.configureMotorModel(R.MotorModel.AccelerationBased);
        j.setMotorMaxForce(220 / timeScale);
        j.setContactsEnabled(false);
        joints.push(j);
        return j;
      };
      for (let i = 0; i < 3; i++) {
        const L = st.legs[i];
        const a = _LEG_ANGLES[i];
        const sx = Math.sin(a), sz = Math.cos(a);
        // Right-hand pitch axis: rotating hanging (-Y) leg by +theta swings outward toward (sx, 0, sz)
        const pitchAx = { x: -sz, y: 0, z: sx };
        const mkDyn = (x, y, z, colDesc) => {
          const b = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, y, z).setLinearDamping(3.5).setAngularDamping(5.5));
          world.createCollider(colDesc.setDensity(0.025).setCollisionGroups(TRIPOD_COLLISION_GROUPS), b);
          bodies.push(b);
          return b;
        };
        const { j0, j1, j2, j3 } = L.joints;
        const collar = mkDyn(j0.x, j0.y, j0.z, R.ColliderDesc.ball(Math.max(1.0, 0.75 * scaleK)));
        const femur = mkDyn((j0.x + j1.x) * 0.5, (j0.y + j1.y) * 0.5, (j0.z + j1.z) * 0.5, R.ColliderDesc.capsule(Math.max(1.5, L1 * 0.45 - radLeg), radLeg));
        const tibia = mkDyn((j1.x + j2.x) * 0.5, (j1.y + j2.y) * 0.5, (j1.z + j2.z) * 0.5, R.ColliderDesc.capsule(Math.max(1.5, L2 * 0.45 - radLeg), radLeg * 0.92));
        const tarsus = mkDyn((j2.x + j3.x) * 0.5, (j2.y + j3.y) * 0.5, (j2.z + j3.z) * 0.5, R.ColliderDesc.capsule(Math.max(1.0, L3 * 0.45 - radLeg * 0.8), radLeg * 0.82));
        const jAz = mkRevolute({ x: sx * hipR, y: -1.15 * scaleK, z: sz * hipR }, { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, pelvis, collar, -0.38, 0.38);
        const jEl = mkRevolute({ x: 0, y: 0, z: 0 }, { x: 0, y: L1 * 0.5, z: 0 }, pitchAx, collar, femur, -1.18 + Math.PI * 0.5, 1.46 + Math.PI * 0.5);
        const jKnee = mkRevolute({ x: 0, y: -L1 * 0.5, z: 0 }, { x: 0, y: L2 * 0.5, z: 0 }, pitchAx, femur, tibia, -2.68, -0.24);
        const jHock = mkRevolute({ x: 0, y: -L2 * 0.5, z: 0 }, { x: 0, y: L3 * 0.5, z: 0 }, pitchAx, tibia, tarsus, -1.25, 1.65);
        const pad = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(L.x, L.y + 0.8 * scaleK, L.z));
        world.createCollider(R.ColliderDesc.cylinder(Math.max(1.0, 0.8 * scaleK), padR * 0.82).setCollisionGroups(TRIPOD_COLLISION_GROUPS), pad);
        bodies.push(pad);
        legs.push({ collar, femur, tibia, tarsus, pad, jAz, jEl, jKnee, jHock, anchorJoint: null });
      }
      rig = { pelvis, bodies, joints, legs, motorCount: joints.length };
      legProxies.set(unitId, rig);
    }

    // Twist-free segment placement: local +Y runs distal (a) -> proximal (b) and local pitchAx (-sz,0,sx)
    // maps directly onto the leg's horizontal swing-plane normal (R = identity when hanging straight down).
    const snapSeg = (body, a, b, planeDir, legIdx) => {
      _vDir.set(b.x - a.x, b.y - a.y, b.z - a.z);
      if (_vDir.lengthSq() > 1e-4) _vDir.normalize(); else _vDir.set(0, 1, 0);
      _vPitch.set(-(planeDir?.z || 0), 0, planeDir?.x || 1);
      if (_vPitch.lengthSq() < 1e-4) _vPitch.set(1, 0, 0);
      _vOut.crossVectors(_vDir, _vPitch);
      if (_vOut.lengthSq() > 1e-4) {
        _vOut.normalize();
        _vPitch.crossVectors(_vOut, _vDir).normalize();
        const ang = _LEG_ANGLES[legIdx];
        const sx = Math.sin(ang), sz = Math.cos(ang);
        _vCol0.set(-sz * _vPitch.x + sx * _vOut.x, -sz * _vPitch.y + sx * _vOut.y, -sz * _vPitch.z + sx * _vOut.z);
        _vCol2.set(sx * _vPitch.x + sz * _vOut.x, sx * _vPitch.y + sz * _vOut.y, sx * _vPitch.z + sz * _vOut.z);
        _mBasis.makeBasis(_vCol0, _vDir, _vCol2);
        _qTmp.setFromRotationMatrix(_mBasis);
      } else {
        _qTmp.setFromUnitVectors(_vUp, _vDir);
      }
      body.setTranslation({ x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5, z: (a.z + b.z) * 0.5 }, true);
      body.setRotation({ x: _qTmp.x, y: _qTmp.y, z: _qTmp.z, w: _qTmp.w }, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    };

    const dyingRigid = st.phase === 'DYING' && (
      st.deathStage === 'CRITICAL_INSTABILITY' ||
      st.deathStage === 'IRREVERSIBLE_TOPPLING' ||
      st.deathStage === 'IMPACT_SETTLING'
    );
    const dc = st.deathControl;
    const motorK = st.phase === 'DYING' && dc ? dc.motorTorqueK : 1;
    const stiffK = st.phase === 'DYING' && dc ? dc.jointStiffnessK : 1;
    const jointLocked = Boolean(st.phase === 'DYING' && dc?.jointLocked);
    const pt = rig.pelvis.translation();
    const drift = Math.hypot(st.pelvis.x - pt.x, st.pelvis.y - pt.y, st.pelvis.z - pt.z);
    _eulTmp.set(st.pitch, st.yaw, st.roll, 'YXZ');
    _qPel.setFromEuler(_eulTmp);
    const directSync = st.phase === 'EMERGENCE' || dyingRigid || drift > H * 0.35;
    if (directSync) {
      rig.pelvis.setTranslation({ x: st.pelvis.x, y: st.pelvis.y, z: st.pelvis.z }, true);
      rig.pelvis.setRotation({ x: _qPel.x, y: _qPel.y, z: _qPel.z, w: _qPel.w }, true);
      rig.pelvis.setLinvel({ x: st.pelvisVel.x, y: st.pelvisVel.y, z: st.pelvisVel.z }, true);
      rig.pelvis.setAngvel({ x: st.pitchVel || 0, y: st.yawVel || 0, z: st.rollVel || 0 }, true);
    } else {
      // Soft velocity-level PD tracking preserves real inertia & physical impulse recoil when colliding with debris/slabs.
      const kpV = 9.0 / timeScale;
      rig.pelvis.setLinvel({
        x: st.pelvisVel.x + (st.pelvis.x - pt.x) * kpV,
        y: st.pelvisVel.y + (st.pelvis.y - pt.y) * kpV,
        z: st.pelvisVel.z + (st.pelvis.z - pt.z) * kpV,
      }, true);
      const pr = rig.pelvis.rotation();
      _qCur.set(pr.x, pr.y, pr.z, pr.w).invert();
      _qErr.multiplyQuaternions(_qPel, _qCur);
      if (_qErr.w < 0) _qErr.set(-_qErr.x, -_qErr.y, -_qErr.z, -_qErr.w);
      const kpW = 10.0 / timeScale;
      rig.pelvis.setAngvel({ x: _qErr.x * 2 * kpW, y: _qErr.y * 2 * kpW, z: _qErr.z * 2 * kpW }, true);
    }

    // Decouple active motor torque (decays during dysfunction/recovery) from structural joint stiffness (stays locked high during collapse).
    const kpJ = (dyingRigid ? (160 * Math.max(1.6, stiffK)) : (160 * (0.65 + 0.35 * stiffK))) / (timeScale * timeScale);
    const kdJ = 2 * 0.94 * Math.sqrt(kpJ);
    const maxMotorF = (jointLocked ? 340 : (dyingRigid ? 210 : (220 * Math.max(0.28, motorK)))) / timeScale;
    let resistAccum = Math.min(1, drift / Math.max(8, H * 0.12));
    for (let i = 0; i < 3; i++) {
      const L = st.legs[i];
      const rl = rig.legs[i];
      rl.pad.setNextKinematicTranslation({ x: L.x, y: L.y + 0.8 * scaleK, z: L.z });
      rl.jAz.setMotorMaxForce(maxMotorF);
      rl.jEl.setMotorMaxForce(maxMotorF);
      rl.jKnee.setMotorMaxForce(jointLocked ? 420 / timeScale : maxMotorF);
      rl.jHock.setMotorMaxForce(jointLocked ? 420 / timeScale : maxMotorF);
      rl.jAz.configureMotorPosition(L.q.az, kpJ, kdJ);
      rl.jEl.configureMotorPosition(L.q.el + Math.PI * 0.5, kpJ, kdJ);
      rl.jKnee.configureMotorPosition(-L.q.knee, kpJ, kdJ);
      rl.jHock.configureMotorPosition(L.q.hock, kpJ, kdJ);
      if (directSync) {
        _qAz.setFromAxisAngle(_vUp, L.q.az);
        _qCur.multiplyQuaternions(_qPel, _qAz);
        rl.collar.setTranslation({ x: L.joints.j0.x, y: L.joints.j0.y, z: L.joints.j0.z }, true);
        rl.collar.setRotation({ x: _qCur.x, y: _qCur.y, z: _qCur.z, w: _qCur.w }, true);
        snapSeg(rl.femur, L.joints.j1, L.joints.j0, L.planeDir, i);
        snapSeg(rl.tibia, L.joints.j2, L.joints.j1, L.planeDir, i);
        snapSeg(rl.tarsus, L.joints.j3, L.joints.j2, L.planeDir, i);
        rl.pad.setTranslation({ x: L.x, y: L.y + 0.8 * scaleK, z: L.z }, true);
      }
      if (L.anchored && !dyingRigid && !rl.anchorJoint) {
        rl.anchorJoint = world.createImpulseJoint(
          R.JointData.spherical({ x: 0, y: -L3 * 0.5, z: 0 }, { x: 0, y: 0.4 * scaleK, z: 0 }),
          rl.tarsus, rl.pad, true
        );
        rl.anchorJoint.setContactsEnabled(false);
      } else if ((!L.anchored || dyingRigid) && rl.anchorJoint) {
        if (rl.anchorJoint.isValid()) world.removeImpulseJoint(rl.anchorJoint, true);
        rl.anchorJoint = null;
      }
      if (!directSync) {
        const tt = rl.tarsus.translation();
        const midX = (L.joints.j2.x + L.joints.j3.x) * 0.5;
        const midY = (L.joints.j2.y + L.joints.j3.y) * 0.5;
        const midZ = (L.joints.j2.z + L.joints.j3.z) * 0.5;
        const lag = Math.hypot(midX - tt.x, midY - tt.y, midZ - tt.z);
        resistAccum = Math.max(resistAccum, Math.min(1, lag / Math.max(6, H * 0.16)));
        if (lag > H * 0.28) {
          rl.tarsus.setTranslation({ x: midX, y: midY, z: midZ }, true);
        }
      }
    }
    st.rapierResistance = directSync ? 0 : Math.min(1, resistAccum * 0.85);
  }

  function removeTripodColliders(unitId) {
    const prefix = `${unitId}:`;
    for (const k of sweptHits.keys()) {
      if (k.startsWith(prefix)) sweptHits.delete(k);
    }
    const { world } = rapier();
    const rig = legProxies.get(unitId);
    if (!rig) return;
    if (world) {
      for (const rl of rig.legs) {
        if (rl.anchorJoint?.isValid?.()) {
          try { world.removeImpulseJoint(rl.anchorJoint, true); } catch {}
        }
      }
      for (const j of rig.joints) {
        if (j?.isValid?.()) {
          try { world.removeImpulseJoint(j, true); } catch {}
        }
      }
      for (const b of rig.bodies) {
        try { world.removeRigidBody(b); } catch {}
      }
    }
    legProxies.delete(unitId);
  }

  // Swept rigid segment-vs-building contact along moving lower tibia (J1->J2) and tarsus (J2->J3)
  function sweepLegContact(st, leg) {
    if (!sim.query || !leg?.joints) return;
    const { j0, j1, j2, j3 } = leg.joints;
    const crushH = st.spec?.crushH ?? (st.H * 0.38);
    const segRad = Math.max(6.0, (st.scaleK || 1) * 1.65);
    const segCount = st.phase === 'DYING' ? 3 : 2;
    for (let s = 0; s < segCount; s++) {
      const a = segCount === 3 ? (s === 0 ? j0 : s === 1 ? j1 : j2) : (s === 0 ? j1 : j2);
      const b = segCount === 3 ? (s === 0 ? j1 : s === 1 ? j2 : j3) : (s === 0 ? j2 : j3);
      if (Math.min(a.y, b.y) > crushH + 6) continue;
      if (sim.inside && !sim.inside(b.x, b.z)) continue;
      const mx = (a.x + b.x) * 0.5, mz = (a.z + b.z) * 0.5;
      const span = Math.hypot(b.x - a.x, b.z - a.z) * 0.5 + segRad + 6;
      const near = sim.query(mx, mz, span);
      for (let i = 0; i < near.length; i++) {
        const bld = near[i];
        const h = bld.y1 - bld.y0;
        if (h > crushH) continue;
        const rec = sim.ledger?.entities?.get(bld.id);
        if (rec?.state >= 4) continue;
        const ck = `${st.id}:${bld.id}`;
        if ((sweptHits.get(ck) ?? -99) > sim.time - 1.5) continue;
        // Closest point on 2D segment to building center
        const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
        const t = clamp(((bld.x - a.x) * dx + (bld.z - a.z) * dz) / l2, 0, 1);
        const cx = a.x + dx * t, cy = a.y + (b.y - a.y) * t, cz = a.z + dz * t;
        if (cy > bld.y1 + segRad || cy < bld.y0 - segRad) continue;
        if (cx >= bld.x0 - segRad && cx <= bld.x1 + segRad && cz >= bld.z0 - segRad && cz <= bld.z1 + segRad) {
          sweptHits.set(ck, sim.time);
          sim.structures?.impact?.({
            id: `leg-sweep:${st.id}:${leg.idx}:${bld.id}:${Math.round(sim.time * 30)}`,
            targetId: bld.id,
            seed: (st.seed ^ Math.imul(leg.idx + 1, 0x7a51) ^ Math.round(sim.time * 60)) >>> 0,
            time: sim.time,
            x: cx, y: Math.max(bld.y0, cy), z: cz,
            vx: dx * 0.4, vy: -4, vz: dz * 0.4,
            fid: -1, alien: true, crush: true, secondary: true, chainDepth: 1,
            size: st.spec?.kind || 'colossus', water: false,
            crater: 0, depth: 0, reach: segRad * 2.2, speed: 150, strength: 1.25, radius: segRad,
          });
          emitFractureBurst(cx, Math.min(bld.y1, cy + 2), cz, dx * 0.15, 2.5, dz * 0.15, bld.rec?.m || 'concrete', Math.min(18, h * 0.4));
        }
      }
      if (s === segCount - 1 && b.y < (ctx.getGroundY?.(b.x, b.z) ?? 0) + 18) {
        const gk = `${st.id}:g:${leg.idx}`;
        if ((sweptHits.get(gk) ?? -99) <= sim.time - 0.35) {
          sweptHits.set(gk, sim.time);
          const ge = {
            id: `leg-g:${st.id}:${leg.idx}:${Math.round(sim.time * 20)}`,
            seed: (st.seed ^ Math.imul(leg.idx + 3, 0x51a7) ^ Math.round(sim.time * 60)) >>> 0,
            time: sim.time, x: b.x, y: b.y, z: b.z,
            vx: (b.x - a.x) * 0.45, vy: -2, vz: (b.z - a.z) * 0.45,
            fid: -1, alien: true, crush: true, secondary: true, chainDepth: 1,
            size: st.spec?.kind || 'colossus', water: false,
            crater: 0, depth: 0, reach: segRad * 1.85, speed: 160, strength: 0.92, radius: segRad,
          };
          sim.vegetation?.impact?.(ge);
          sim.props?.impact?.(ge);
          sim.mobility?.impact?.(ge);
        }
      }
    }
  }

  // Pooled 64x64 m Rapier ColliderDesc.heightfield patches synced atomically on terrain transaction commits
  function syncTerrainPatch(cx, cz) {
    const { R, world } = rapier();
    if (!R || !world || !ctx.getGroundY) return false;
    const heights = new Float32Array(HF_N * HF_N);
    const x0 = cx - HF_SPAN * 0.5, z0 = cz - HF_SPAN * 0.5;
    const step = HF_SPAN / (HF_N - 1);
    for (let ix = 0; ix < HF_N; ix++) {
      for (let iz = 0; iz < HF_N; iz++) {
        // Rapier heightfield column-major layout (nrows = HF_N - 1, ncols = HF_N - 1)
        heights[ix * HF_N + iz] = ctx.getGroundY(x0 + ix * step, z0 + iz * step);
      }
    }
    const idx = hfCursor % MAX_HEIGHTFIELD_PATCHES;
    hfCursor++;
    if (hfPatches[idx]) {
      try { world.removeCollider(hfPatches[idx].collider, true); } catch {}
      try { world.removeRigidBody(hfPatches[idx].body); } catch {}
    }
    try {
      const flags = R.HeightFieldFlags?.FIX_INTERNAL_EDGES ?? 1;
      const body = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(cx, 0, cz));
      const desc = R.ColliderDesc.heightfield(HF_N - 1, HF_N - 1, heights, { x: HF_SPAN, y: 1, z: HF_SPAN }, flags);
      const collider = world.createCollider(desc, body);
      hfPatches[idx] = { cx, cz, body, collider, heights };
      return true;
    } catch {
      return false;
    }
  }

  // Bounded hero deformable asphalt crust peel slabs (<= 4 desktop, Rapier 0.21.0 XPBD SoftBody or kinematic peel fallback)
  function spawnEmergenceSlabs(x, y, z, R = 42, seed = 1) {
    if (lite || !ctx.scene) return 0;
    const rand = rng((seed ^ 0x51ab) >>> 0);
    const { R: RAPIER, world } = rapier();
    const count = Math.min(MAX_HERO_SLABS, 4);
    let created = 0;
    for (let i = 0; i < count; i++) {
      if (heroSlabs.length >= MAX_HERO_SLABS) {
        const old = heroSlabs.shift();
        old.mesh.removeFromParent();
        old.geo.dispose();
        if (old.softBody && world?.removeSoftBody) {
          try { world.removeSoftBody(old.softBody); } catch {}
        }
      }
      const ang = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.45;
      const dist = R * (0.28 + 0.24 * rand());
      const sx = clamp(R * (0.16 + rand() * 0.08), 5.5, 16);
      const sz = clamp(R * (0.13 + rand() * 0.07), 4.5, 13);
      const px = x + Math.cos(ang) * dist, pz = z + Math.sin(ang) * dist;
      if (sim.inside && !sim.inside(px, pz)) continue;
      const py = (ctx.getGroundY?.(px, pz) ?? y) + 0.35;
      const geo = buildSlabBaseGeo(sx, sz);
      const basePos = new Float32Array(geo.attributes.position.array);
      const mesh = new THREE.Mesh(geo, getSlabMaterial());
      mesh.customDepthMaterial = slabDepthMat;
      mesh.name = 'disaster-asphalt-slab';
      mesh.userData.dyn = true;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.position.set(px, py, pz);
      mesh.rotation.set((rand() - 0.5) * 0.45, ang, (rand() - 0.5) * 0.45);
      ctx.scene.add(mesh);

      let softBody = null;
      if (RAPIER?.SoftBodyDesc?.trimesh && world?.createSoftBody) {
        try {
          const verts = new Float32Array(basePos.length);
          for (let v = 0; v < basePos.length; v += 3) {
            verts[v] = basePos[v] + px;
            verts[v + 1] = basePos[v + 1] + py;
            verts[v + 2] = basePos[v + 2] + pz;
          }
          const indices = new Uint32Array(geo.index.array);
          const sd = RAPIER.SoftBodyDesc.trimesh(verts, indices);
          sd.setMass?.(1400);
          sd.setEdgeCompliance?.(0.002);
          sd.setBendEdges?.(true);
          sd.setBendCompliance?.(0.015);
          softBody = world.createSoftBody(sd);
          const impX = Math.cos(ang) * 720, impY = 1850, impZ = Math.sin(ang) * 720;
          if (softBody?.applyParticleImpulse) {
            for (let p = 0; p < SLAB_GRID * SLAB_GRID; p++) {
              softBody.applyParticleImpulse(p, { x: impX, y: impY * (0.6 + 0.4 * (p % SLAB_GRID) / SLAB_GRID), z: impZ });
            }
          }
          mesh.position.set(0, 0, 0);
          mesh.rotation.set(0, 0, 0);
        } catch {
          softBody = null;
        }
      }
      heroSlabs.push({
        mesh, geo, basePos, softBody, born: sim.time,
        px, py, pz, vx: Math.cos(ang) * (9.5 + 0.16 * R), vy: 12.5 + rand() * 5.2, vz: Math.sin(ang) * (9.5 + 0.16 * R),
        rx: mesh.rotation.x, ry: ang, rz: mesh.rotation.z,
        vrx: (rand() - 0.5) * 2.6, vrz: (rand() - 0.5) * 2.6,
        curl: 0.25 + rand() * 0.28,
      });
      created++;
    }
    return created;
  }

  function step(dt) {
    if (!(dt > 0) || !heroSlabs.length) return;
    const { world } = rapier();
    const wells = sim.gravityWells || [];
    const attrOn = ALIEN_TUNING.dbgAttraction > 0.5;
    const clipOn = ALIEN_TUNING.dbgClip > 0.5;
    for (let i = heroSlabs.length - 1; i >= 0; i--) {
      const s = heroSlabs[i];
      if (s.softBody && s.softBody.particlePositions) {
        const pts = s.softBody.particlePositions();
        // Pull XPBD soft-body asphalt particles inward toward any active singularity!
        if (wells.length && s.softBody.addParticleForce) {
          let swallowed = 0;
          const nP = Math.floor(pts.length / 3);
          for (let p = 0; p < nP; p++) {
            const px = pts[p * 3], py = pts[p * 3 + 1], pz = pts[p * 3 + 2];
            for (let wi = 0; wi < wells.length; wi++) {
              const w = wells[wi];
              if (!w.active) continue;
              if (evalAnomalySDF(px, py, pz, w) <= 0.02) { swallowed++; break; }
              const rx = w.x - px, ry = (w.baseY + w.Ry * 0.4) - py, rz = w.z - pz;
              const d = Math.hypot(rx, ry, rz);
              if (d < w.pullRadius && d > 1) {
                const f = (w.pullG || 120) * w.strength * 28 / (1 + (d / Math.max(8, w.Rx * 1.5)) ** 1.3);
                s.softBody.addParticleForce(p, { x: (rx / d) * f, y: (ry / d) * f + 600, z: (rz / d) * f });
              }
            }
          }
          if (swallowed > nP * 0.6) {
            s.mesh.removeFromParent(); s.geo.dispose();
            try { world?.removeSoftBody?.(s.softBody); } catch {}
            heroSlabs.splice(i, 1);
            continue;
          }
        }
        const attr = s.geo.attributes.position;
        if (pts.length === attr.array.length) {
          attr.array.set(pts);
          attr.needsUpdate = true;
          s.geo.computeVertexNormals();
        }
      } else {
        // Kinematic/ballistic peel + inward gravitational transport fallback
        s.vy -= 9.81 * dt;
        let absorbedSlab = false;
        if (attrOn) {
          for (let wi = 0; wi < wells.length; wi++) {
            const w = wells[wi];
            if (!w.active) continue;
            const dH = Math.hypot(w.x - s.px, w.z - s.pz);
            if (dH >= w.pullRadius) continue;
            const kin = evalGravityKinematics(s.px, s.py, s.pz, s.vx, s.vy, s.vz, w, 1.08, dt);
            if (clipOn && sweptHitAnomaly(evalAnomalySDF, s.px, s.py, s.pz, s.px + s.vx * dt, s.py + s.vy * dt, s.pz + s.vz * dt, w, 0.02)) { absorbedSlab = true; w.notifyGulp?.(0.14); break; }
            if (dH > 1) {
              s.vx += kin.ax * dt; s.vy += kin.ay * dt; s.vz += kin.az * dt;
              const sp = Math.hypot(s.vx, s.vy, s.vz);
              if (sp > kin.maxSpeed) { const kS = kin.maxSpeed / sp; s.vx *= kS; s.vy *= kS; s.vz *= kS; }
              if (clipOn && sweptHitAnomaly(evalAnomalySDF, s.px, s.py, s.pz, s.px + s.vx * dt, s.py + s.vy * dt, s.pz + s.vz * dt, w, 0.02)) { absorbedSlab = true; w.notifyGulp?.(0.14); break; }
            }
          }
        }
        if (absorbedSlab || sim.time - s.born > 28) {
          s.mesh.removeFromParent(); s.geo.dispose();
          heroSlabs.splice(i, 1);
          continue;
        }
        s.px += s.vx * dt; s.py += s.vy * dt; s.pz += s.vz * dt;
        const onSlabS = !sim.inside || sim.inside(s.px, s.pz);
        if (!onSlabS) {
          s.mesh.removeFromParent(); s.geo.dispose();
          heroSlabs.splice(i, 1);
          continue;
        }
        const gy = onSlabS ? (ctx.getGroundY?.(s.px, s.pz) ?? 0) : -120;
        if (s.py < gy + 0.25 && s.vy < 0) {
          s.py = gy + 0.25;
          s.vx *= 0.65; s.vz *= 0.65; s.vy *= -0.18;
          s.vrx *= 0.5; s.vrz *= 0.5;
        }
        s.rx += s.vrx * dt; s.rz += s.vrz * dt;
        s.mesh.position.set(s.px, s.py, s.pz);
        s.mesh.rotation.set(s.rx, s.ry, s.rz);
        // Plastic buckle curl in vertex buffer
        const attr = s.geo.attributes.position;
        const arr = attr.array, base = s.basePos;
        const curlK = Math.min(1, (sim.time - s.born) * 1.8) * s.curl;
        for (let v = 0; v < arr.length; v += 3) {
          const bx = base[v], bz = base[v + 2];
          arr[v] = bx;
          arr[v + 1] = base[v + 1] + curlK * 0.08 * (bx * bx + bz * bz);
          arr[v + 2] = bz;
        }
        attr.needsUpdate = true;
      }
    }
  }

  function reset() {
    const { world } = rapier();
    for (const uid of [...legProxies.keys()]) removeTripodColliders(uid);
    for (const p of hfPatches) {
      if (!p || !world) continue;
      try { world.removeCollider(p.collider, true); } catch {}
      try { world.removeRigidBody(p.body); } catch {}
    }
    hfPatches.length = 0;
    hfCursor = 0;
    for (const s of heroSlabs) {
      s.mesh.removeFromParent();
      s.geo.dispose();
      if (s.softBody && world?.removeSoftBody) {
        try { world.removeSoftBody(s.softBody); } catch {}
      }
    }
    heroSlabs.length = 0;
    stages.clear();
    absorbed.clear();
    sweptHits.clear();
  }

  scope.trackCleanup(reset);

  function onRiftPinchOff(info) {
    if (!info || !(info.clearR > 0) || !heroSlabs.length) return;
    const { world } = rapier();
    const { x: cx, z: cz, clearR: r } = info;
    const r2 = r * r, airR2 = (r * 1.6) * (r * 1.6);
    for (let i = heroSlabs.length - 1; i >= 0; i--) {
      const s = heroSlabs[i];
      const d2 = (s.px - cx) ** 2 + (s.pz - cz) ** 2;
      const air = s.py > (ctx.getGroundY?.(s.px, s.pz) ?? 0) + 1.5;
      if (d2 > r2 && !(air && d2 <= airR2)) continue;
      s.mesh.removeFromParent();
      s.geo.dispose();
      if (s.softBody && world?.removeSoftBody) { try { world.removeSoftBody(s.softBody); } catch {} }
      heroSlabs.splice(i, 1);
    }
  }

  return {
    ENTITY_STAGE,
    MATERIAL_CONSTITUTIVE,
    constitutiveOf,
    stageOf,
    transition,
    emitFractureBurst,
    evalFluidEntrainment,
    syncTripodColliders,
    removeTripodColliders,
    sweepLegContact,
    syncTerrainPatch,
    spawnEmergenceSlabs,
    step,
    onRiftPinchOff,
    reset,
    dispose: scope.dispose,
    stats: () => ({
      trackedEntities: stages.size,
      absorbedCount: absorbed.size,
      legProxyUnits: legProxies.size,
      heightfieldPatches: hfPatches.filter(Boolean).length,
      heroSlabs: heroSlabs.length,
    }),
  };
}
