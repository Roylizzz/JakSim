import { rng } from './random.js';
import { ALIEN_TUNING } from './alien-tuning.js';

// Front-Left (+60 deg), Front-Right (-60 deg), Rear (180 deg) iconic 120-deg tripod stance.
const LEG_ANGLES = Object.freeze([Math.PI / 3, -Math.PI / 3, Math.PI]);
const TARGET_PREFS = Object.freeze(['towers', 'boulevard', 'landmark', 'dense']);
export const DEATH_VARIANTS = Object.freeze(['LATERAL_TOPPLING', 'FORWARD_TOPPLING', 'BACKWARD_TOPPLING']);
export const DEATH_STAGES = Object.freeze([
  'MOTOR_DYSFUNCTION',
  'FAILED_RECOVERY',
  'CRITICAL_INSTABILITY',
  'IRREVERSIBLE_TOPPLING',
  'IMPACT_SETTLING',
  'DEAD',
]);
// Hard biomechanical joint angle limits (radians). Zero unconstrained hyperextension, braiding, or noodle folding.
export const LEG_JOINT_LIMITS = Object.freeze({
  azMin: -0.38, azMax: 0.38,        // ±21.8 deg tight hip abduction stop (prevents leg twisting/crossing on planted feet!)
  elMin: -1.18, elMax: 1.46,        // -68..+84 deg hip elevation (allows deep-pit emergence arch)
  kneeMin: 0.24, kneeMax: 2.68,     // 14..153 deg outward knee flexion (always bows outward)
  hockMin: -1.25, hockMax: 1.65,    // bounded reverse-hock inflection
});
const SECTOR_STEP = (Math.PI * 2) / 3;  // 120-deg tripod chassis radial symmetry
const MAX_STEP_YAW = 0.34;              // ~19.5 deg max pivot turn per single step
const MAX_ANCHORED_TWIST = 0.30;        // ~17.2 deg hard chassis yaw lock relative to every anchored foot
const MIN_FOOT_AZ_SEP = 1.18;           // ~67.6 deg minimum angular spacing between any two feet (zero crossing!)

const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
export const wrapAngle = a => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};

// Full 3x3 row-major rotation matrix matching Three.js Euler(pitch, yaw, roll, 'YXZ') = Ry * Rx * Rz.
function yxzBasis(pitch, yaw, roll, m) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cx = Math.cos(pitch), sx = Math.sin(pitch);
  const cz = Math.cos(roll), sz = Math.sin(roll);
  m[0] = cy * cz + sy * sx * sz; m[1] = sy * sx * cz - cy * sz; m[2] = sy * cx;
  m[3] = cx * sz;                m[4] = cx * cz;                m[5] = -sx;
  m[6] = cy * sx * sz - sy * cz; m[7] = sy * sz + cy * sx * cz; m[8] = cy * cx;
  return m;
}

function mulR(m, x, y, z, out) {
  out.x = m[0] * x + m[1] * y + m[2] * z;
  out.y = m[3] * x + m[4] * y + m[5] * z;
  out.z = m[6] * x + m[7] * y + m[8] * z;
  return out;
}

function mulRT(m, x, y, z, out) {
  out.x = m[0] * x + m[3] * y + m[6] * z;
  out.y = m[1] * x + m[4] * y + m[7] * z;
  out.z = m[2] * x + m[5] * y + m[8] * z;
  return out;
}

function rotAxisInPlace(v, ax, ay, az, ang) {
  if (Math.abs(ang) < 1e-9) return v;
  const c = Math.cos(ang), s = Math.sin(ang), oc = 1 - c;
  const x = v.x, y = v.y, z = v.z;
  const dot = (ax * x + ay * y + az * z) * oc;
  v.x = x * c + (ay * z - az * y) * s + ax * dot;
  v.y = y * c + (az * x - ax * z) * s + ay * dot;
  v.z = z * c + (ax * y - ay * x) * s + az * dot;
  return v;
}

function jointBendAngle(a, b, c) {
  const ux = a.x - b.x, uy = a.y - b.y, uz = a.z - b.z;
  const vx = c.x - b.x, vy = c.y - b.y, vz = c.z - b.z;
  const d = Math.hypot(ux, uy, uz) * Math.hypot(vx, vy, vz);
  if (d < 1e-8) return Math.PI;
  return Math.acos(clamp((ux * vx + uy * vy + uz * vz) / d, -1, 1));
}

// Exact world-space rotated +Y axis matching Three.js Euler(pitch, yaw, roll, 'YXZ').
export function yxzUp(pitch, yaw, roll, out) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cx = Math.cos(pitch), sx = Math.sin(pitch);
  const cz = Math.cos(roll), sz = Math.sin(roll);
  out.x = sy * sx * cz - cy * sz;
  out.y = cx * cz;
  out.z = sy * sz + cy * sx * cz;
  return out;
}

// Single ground-preserving exact-length projection for a 3-link leg chain (|j1-j0|=len1, |j2-j1|=len2, |j3-j2|=len3).
// Preserves exact segment length while keeping each joint >= minY via horizontal sphere-plane intersection.
export function lockChainLengths(j0, j1, j2, j3, len1, len2, len3, minY1, minY2, minY3) {
  const project = (a, b, len, minY) => {
    let dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const d = Math.hypot(dx, dy, dz);
    if (d > 1e-6) {
      const s = len / d;
      dx *= s; dy *= s; dz *= s;
    } else {
      dx = len; dy = 0; dz = 0;
    }
    if (a.y + dy < minY) {
      const clampedDy = clamp(minY - a.y, -len, len);
      const remH = Math.sqrt(Math.max(0, len * len - clampedDy * clampedDy));
      const curH = Math.hypot(dx, dz);
      if (curH > 1e-5) {
        const hs = remH / curH;
        dx *= hs; dz *= hs;
      } else {
        dx = remH; dz = 0;
      }
      dy = clampedDy;
    }
    b.x = a.x + dx;
    b.y = a.y + dy;
    b.z = a.z + dz;
  };
  project(j0, j1, len1, minY1);
  project(j1, j2, len2, minY2);
  project(j2, j3, len3, minY3);
}

const nearestSymmetricYaw = (desired, ref, prevTarget = null) => {
  let best = desired, bestAbs = Infinity;
  const prevDiff = prevTarget != null ? Math.abs(wrapAngle(prevTarget - ref)) : Infinity;
  for (let k = -1; k <= 1; k++) {
    const cand = wrapAngle(desired + k * SECTOR_STEP);
    let d = Math.abs(wrapAngle(cand - ref));
    // Wide hysteresis around the ±60-deg 120-deg symmetry boundary so straight marches never oscillate +60 <-> -60
    if (prevTarget != null && Math.abs(wrapAngle(cand - prevTarget)) < 0.35 && prevDiff < 1.32) d -= 0.46;
    if (d < bestAbs) { bestAbs = d; best = cand; }
  }
  return best;
};

/**
 * Pure, renderer-free, 100% deterministic colossal Void Tripod locomotion & autonomous
 * intelligence engine.
 *
 * Hierarchical State Machine:
 *   ATMOSPHERIC_ANOMALY -> LIGHTNING -> EMERGENCE -> AWAKENING ->
 *   ROAMING <-> OBSERVING -> CHARGING -> SINGULARITY_DISCHARGE -> RECOVERY -> ROAMING
 *
 * Leg Stepping Lifecycle (independent per leg, >= 2 anchored always during roam):
 *   SUPPORT -> UNLOAD -> LIFT -> SWING -> APPROACH -> CONTACT -> WEIGHT_TRANSFER -> SUPPORT
 *
 * Uses closed-form 3-link biomechanical IK with hard joint stops, Froude-scaled gait, physical terrain
 * breach emergence, tri-lobe FootContact emission, and discrete Singularity Projectiles.
 */
export function createTripodEntity(spec, spawnTarget, seed, startTime = 0, helpers = {}) {
  const random = rng(seed >>> 0);
  let localProjSeq = 1;
  const H = spec.tripodHeight || 200;
  const scaleK = H / 38;
  const timeScale = Math.sqrt(Math.max(1, H / 200));
  const pelvisRestH = H * 0.685;
  const headOffsetY = 4.90 * scaleK;
  const hipR = 1.56 * scaleK;
  const stanceR = H * 0.295;
  const legLen = spec.legLen || H * 0.90;
  const L1 = spec.femurLen || legLen * 0.36;
  const L2 = spec.tibiaLen || legLen * 0.42;
  const L3 = spec.tarsusLen || legLen * 0.22;
  const ankleOffY = 2.1 * scaleK;
  const padR = spec.footPadR || H * 0.038;
  const crushH = spec.crushH ?? H * 0.38;
  const stepOverH = spec.stepOverH ?? H * 0.46;
  const walkSpeed = spec.walkSpeed || Math.sqrt(0.08 * 9.81 * legLen);
  const baseSwingDur = spec.swingDur || 0.65 * Math.sqrt(legLen / 9.81);
  const maxTurnRate = spec.turnRate || 0.28;
  const fireRangeMin = H * 1.15;
  const fireRangeMax = H * 2.45;
  const massKt = spec.massKt || Math.max(12, 42 * Math.pow(H / 200, 2.4));
  const loadK = clamp(massKt / 310, 0.25, 1.0);
  const emergeR = Math.max(22, H * 0.24);

  const groundAt = helpers.groundAt || (() => 0);
  const queryBuildings = helpers.queryBuildings || (() => []);
  const isInside = helpers.inside || (() => true);
  const clampInsideHelper = helpers.clampInside || null;
  const regionWaypoints = Array.isArray(helpers.regionWaypoints) ? helpers.regionWaypoints : [];
  const isRiftVoid = helpers.isRiftVoid || (() => false);
  const waterAt = helpers.waterAt || (() => false);
  const scoreTarget = helpers.scoreTarget || (() => 1);
  const surfaceAt = helpers.surfaceAt || (() => 'asphalt');
  const getPeers = helpers.peers || (() => []);
  const clampPos = (x, z, margin = 0) => (clampInsideHelper ? clampInsideHelper(x, z, margin) : { x, z });

  const onPhase = helpers.onPhase || null;
  const onAnomaly = helpers.onAnomaly || null;
  const onLightningStrike = helpers.onLightningStrike || null;
  const onHeave = helpers.onHeave || null;
  const onFracture = helpers.onFracture || null;
  const onLegBreach = helpers.onLegBreach || null;
  const onBodyBreach = helpers.onBodyBreach || null;
  const onSubsurfaceStep = helpers.onSubsurfaceStep || null;
  const onSettle = helpers.onSettle || null;
  const onFootContact = helpers.onFootContact || null;
  const onLegLift = helpers.onLegLift || null;
  const onLegSweep = helpers.onLegSweep || null;
  const onHorn = helpers.onHorn || null;
  const onChargeStart = helpers.onChargeStart || null;
  const onProjectileLaunch = helpers.onProjectileLaunch || null;
  const onProjectileImpact = helpers.onProjectileImpact || null;
  const onRiftCollapse = helpers.onRiftCollapse || null;
  const onDeathStart = helpers.onDeathStart || null;
  const onDeathAudioCue = helpers.onDeathAudioCue || null;
  const onDeathImpact = helpers.onDeathImpact || null;
  const onDeathPartImpact = helpers.onDeathPartImpact || null;
  const onDeathSettled = helpers.onDeathSettled || null;
  const explicitDeathVariant = DEATH_VARIANTS.includes(spec.deathVariant) ? spec.deathVariant : null;
  const preferredDeathVariant = explicitDeathVariant || (DEATH_VARIANTS.includes(spec.preferredDeathVariant) ? spec.preferredDeathVariant : null);

  // Seeded encounter personality: favors long predatory straight marches & path-crushing over spamming rifts
  const personality = {
    aggression: 0.28 + random() * 0.24,
    patience: 0.72 + random() * 0.78,
    curiosity: 0.42 + random() * 0.68,
    cooldownMin: (22.0 + random() * 8.0) * timeScale,
    cooldownMax: (36.0 + random() * 14.0) * timeScale,
    targetPref: TARGET_PREFS[Math.floor(random() * TARGET_PREFS.length)],
    bankSign: random() < 0.5 ? 1 : -1,
    slipAt: 0.54 + random() * 0.14,
  };

  const initialYaw = (random() * Math.PI * 2) - Math.PI;
  const spawnClamped = clampPos(spawnTarget.x, spawnTarget.z, Math.min(480, Math.max(80, H * 0.60)));
  const pickX = spawnClamped.x;
  const pickZ = spawnClamped.z;
  const emergeX = pickX;
  const emergeZ = pickZ;
  const emergeG = groundAt(emergeX, emergeZ);
  const lifeLimit = Math.max(36, (spec.lifetime || 80) * (0.88 + random() * 0.24));

  // Seeded procedural arrival & emergence timings (scaled by sqrt(H) for colossal inertia)
  const staggerExtra = spec.archetype === 'III' ? (0.4 + random() * 3.8) : 0;
  const anomalyDur = (spec.arrivalDur || 3.4) * (0.82 + random() * 0.36) + staggerExtra;
  const lightningDur = (2.1 + random() * 1.15) * timeScale;
  const emergenceDur = (4.4 + random() * 1.45) * timeScale;
  const pressureDur = (1.15 + 0.25 * random()) * Math.sqrt(timeScale);
  const legDeployDur = (1.28 + 0.16 * ((seed >>> 0) % 3)) * Math.sqrt(timeScale);
  const liftDur = 1.65 * Math.sqrt(timeScale);
  const settleDur = 0.85 * Math.sqrt(timeScale);
  const awakeningDur = (2.1 + random() * 1.1) * timeScale;
  const minFirstRoam = (baseSwingDur * 3.0) + random() * (baseSwingDur * 1.1);

  // Build deterministic precursor + monumental primary lightning schedule
  const boltCount = 4 + Math.floor(random() * 3);
  const bolts = [];
  for (let i = 0; i < boltCount; i++) {
    const isPrimary = i === boltCount - 1;
    const tFrac = isPrimary ? 0.86 + random() * 0.08 : (i + 0.12 + random() * 0.55) * (0.78 / Math.max(1, boltCount - 1));
    const a = random() * Math.PI * 2;
    const d = isPrimary ? emergeR * 0.08 * random() : emergeR * (0.28 + random() * 0.85);
    const bp = clampPos(emergeX + Math.cos(a) * d, emergeZ + Math.sin(a) * d, 16);
    bolts.push({
      at: tFrac * lightningDur,
      x: bp.x,
      z: bp.z,
      primary: isPrimary,
      intensity: isPrimary ? 1.38 : 0.68 + 0.42 * (i / Math.max(1, boltCount - 1)),
      returnStrokes: isPrimary ? (3 + (Math.floor(random() * 2))) : 2,
      seed: ((seed ^ Math.imul(i + 1, 0x9e3779b1)) >>> 0) || 1,
    });
  }
  bolts.sort((a, b) => a.at - b.at);

  // Deterministic shuffled leg breach order
  const legOrder = [0, 1, 2];
  for (let i = 2; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [legOrder[i], legOrder[j]] = [legOrder[j], legOrder[i]];
  }

  function sampleNormal(x, z, out) {
    const e = Math.max(1.5, padR * 0.25);
    const hL = groundAt(x - e, z), hR = groundAt(x + e, z);
    const hD = groundAt(x, z - e), hU = groundAt(x, z + e);
    const nx = hL - hR, ny = e * 2, nz = hD - hU;
    const inv = 1 / Math.hypot(nx, ny, nz);
    out.x = nx * inv; out.y = ny * inv; out.z = nz * inv;
  }

  function footBaseOffset(legIdx, yaw, radiusMul = 1) {
    const a = yaw + LEG_ANGLES[legIdx];
    const r = stanceR * radiusMul;
    return { x: Math.sin(a) * r, z: Math.cos(a) * r };
  }

  const _hipR = new Float64Array(9);
  // Exact Three.js YXZ Euler rotation matching pelvisGrp.rotation.set(pitch, yaw, roll, 'YXZ')
  function hipWorld(legIdx, out) {
    const a = LEG_ANGLES[legIdx];
    const x = Math.sin(a) * hipR;
    const y = -1.15 * scaleK;
    const z = Math.cos(a) * hipR;
    yxzBasis(state.pitch, state.yaw, state.roll, _hipR);
    mulR(_hipR, x, y, z, out);
    out.x += state.pelvis.x;
    out.y += state.pelvis.y;
    out.z += state.pelvis.z;
    return out;
  }

  /**
   * Terrain- & structure-aware foothold resolver:
   * - Buildings <= spec.crushH are VALID footholds (the giant foot plants on/through them and crushes them!).
   * - Skyscrapers > spec.crushH are avoided cleanly (no leg clipping through Monas/towers!).
   * - Avoids open water and active singularity voids.
   */
  function resolveFootSpot(ix, iz) {
    let fx = ix, fz = iz;
    for (let iter = 0; iter < 3; iter++) {
      let pushed = false;
      const near = queryBuildings(fx, fz, padR + 18);
      for (let i = 0; i < near.length; i++) {
        const b = near[i];
        const bh = b.y1 - b.y0;
        if (bh <= crushH) continue; // Crushable! Never steer the foot away.
        const pad = padR * 0.92;
        if (fx >= b.x0 - pad && fx <= b.x1 + pad && fz >= b.z0 - pad && fz <= b.z1 + pad) {
          const cx = (b.x0 + b.x1) * 0.5, cz = (b.z0 + b.z1) * 0.5;
          const ox = fx - cx, oz = fz - cz;
          const rawL = Math.hypot(ox, oz);
          const ux = rawL > 1e-3 ? ox / rawL : Math.cos(initialYaw);
          const uz = rawL > 1e-3 ? oz / rawL : Math.sin(initialYaw);
          const pushR = Math.hypot(b.x1 - b.x0, b.z1 - b.z0) * 0.5 + pad + 2;
          fx = cx + ux * pushR;
          fz = cz + uz * pushR;
          pushed = true;
        }
      }
      if (isRiftVoid(fx, fz)) {
        const a = initialYaw + iter * 2.1;
        fx += Math.cos(a) * (padR * 1.4);
        fz += Math.sin(a) * (padR * 1.4);
        pushed = true;
      }
      if (!pushed) break;
    }
    const cf = clampPos(fx, fz, Math.max(12, padR + 8));
    fx = cf.x; fz = cf.z;
    const gy = groundAt(fx, fz);
    return { x: fx, y: gy, z: fz };
  }

  function computeSwingApex(sx, sy, sz, gx, gy, gz) {
    let maxObs = Math.max(sy, gy) + H * 0.085;
    const mx = (sx + gx) * 0.5, mz = (sz + gz) * 0.5;
    const span = Math.hypot(gx - sx, gz - sz) * 0.5 + padR;
    const near = queryBuildings(mx, mz, span);
    for (let i = 0; i < near.length; i++) {
      const b = near[i];
      const bh = b.y1 - b.y0;
      if (bh > stepOverH) continue;
      // Check midpoint & quarter points along foot swing path
      for (let k = 1; k <= 3; k++) {
        const u = k * 0.25;
        const px = sx + (gx - sx) * u, pz = sz + (gz - sz) * u;
        if (px >= b.x0 - padR * 0.4 && px <= b.x1 + padR * 0.4 && pz >= b.z0 - padR * 0.4 && pz <= b.z1 + padR * 0.4) {
          maxObs = Math.max(maxObs, b.y1 + Math.max(4, H * 0.032));
        }
      }
    }
    return Math.min(state.pelvis.y - H * 0.14, maxObs);
  }

  // Initialize 3 fixed-length 3-link biomechanical legs folded compactly underground beneath emergence site
  const legs = [];
  for (let i = 0; i < 3; i++) {
    const off = footBaseOffset(i, initialYaw, 1.04);
    const spot = resolveFootSpot(emergeX + off.x, emergeZ + off.z);
    const orderRank = legOrder.indexOf(i);
    const initX = emergeX + off.x * 0.34;
    const initY = emergeG - H * 0.18;
    const initZ = emergeZ + off.z * 0.34;
    const nomYaw = initialYaw + LEG_ANGLES[i];
    const rx0 = Math.sin(nomYaw), rz0 = Math.cos(nomYaw);
    const j0 = { x: emergeX + rx0 * hipR, y: emergeG - H * 0.55 - H * 0.03, z: emergeZ + rz0 * hipR };
    const j1 = { x: j0.x + rx0 * L1 * 0.78, y: j0.y + L1 * 0.62, z: j0.z + rz0 * L1 * 0.78 };
    const j2 = { x: j1.x - rx0 * L2 * 0.24, y: j1.y - L2 * 0.97, z: j1.z - rz0 * L2 * 0.24 };
    const j3 = { x: j2.x + rx0 * L3 * 0.14, y: j2.y - L3 * 0.99, z: j2.z + rz0 * L3 * 0.14 };
    legs.push({
      idx: i,
      cycle: 'SUPPORT',
      cycleT: 0,
      cycleDur: 0.25,
      x: initX,
      y: initY,
      z: initZ,
      lockX: spot.x,
      lockY: spot.y,
      lockZ: spot.z,
      prevY: initY,
      vy: 0,
      startX: initX,
      startY: initY,
      startZ: initZ,
      goalX: spot.x,
      goalY: spot.y,
      goalZ: spot.z,
      apexY: spot.y + H * 0.12,
      footYaw: wrapAngle(nomYaw),
      footPitch: 0,
      normal: { x: 0, y: 1, z: 0 },
      anchored: false,
      plantedOnEmerge: false,
      breachFired: false,
      emergeProg: 0,
      emergeArchBlend: 1,
      smoothSwingFold: 0,
      unfoldStart: 0.16 + orderRank * 0.13,
      unfoldEnd: 0.36 + orderRank * 0.13,
      load: 0.33,
      loadTorque: 0,
      jointOmegaMax: 0,
      conduitPulse: 0,
      segLens: [L1, L2, L3],
      q: { az: 0, el: 0.62, knee: 1.85, hock: 0.35 },
      qd: { az: 0, el: 0, knee: 0, hock: 0 },
      flexDisp: 0,
      flexVel: 0,
      spasmFlex: 0,
      prevLoad: 0.33,
      planeDir: { x: rx0, z: rz0 },
      joints: { j0, j1, j2, j3 },
      prevJoints: {
        j1: { x: j1.x, y: j1.y, z: j1.z },
        j2: { x: j2.x, y: j2.y, z: j2.z },
        j3: { x: j3.x, y: j3.y, z: j3.z },
      },
      bezier: {
        p0: { x: j0.x, y: j0.y, z: j0.z },
        p1: { x: j1.x, y: j1.y, z: j1.z },
        p2: { x: j2.x, y: j2.y, z: j2.z },
        p3: { x: j3.x, y: j3.y, z: j3.z },
      },
    });
  }

  const visitedRifts = [];
  const visitedRegions = new Set();
  const state = {
    id: 0,
    seed: seed >>> 0,
    spec,
    H,
    scaleK,
    phase: 'ATMOSPHERIC_ANOMALY',
    phaseTime: 0,
    phaseDur: anomalyDur,
    age: 0,
    startTime,
    lifeLimit,
    done: false,
    dead: false,
    submerged: true,
    emergeK: 0,
    emergeStage: 'PRESSURE',
    emergeStageTime: 0,
    emergeResistance: 0,
    emergeLegProg: [0, 0, 0],
    emergeLiftProg: 0,
    emergeSite: { x: emergeX, y: emergeG, z: emergeZ, R: emergeR },
    subsurfaceProxies: {
      head: { x: emergeX, y: emergeG - H * 0.20, z: emergeZ, r: H * 0.145, vx: 0, vy: 0, vz: 0, pushing: false },
      legs: [
        { tipX: emergeX, tipY: emergeG - H * 0.3, tipZ: emergeZ, midX: emergeX, midY: emergeG - H * 0.3, midZ: emergeZ, r: Math.max(4, padR * 0.85), vx: 0, vy: 0, vz: 0, pushing: false },
        { tipX: emergeX, tipY: emergeG - H * 0.3, tipZ: emergeZ, midX: emergeX, midY: emergeG - H * 0.3, midZ: emergeZ, r: Math.max(4, padR * 0.85), vx: 0, vy: 0, vz: 0, pushing: false },
        { tipX: emergeX, tipY: emergeG - H * 0.3, tipZ: emergeZ, midX: emergeX, midY: emergeG - H * 0.3, midZ: emergeZ, r: Math.max(4, padR * 0.85), vx: 0, vy: 0, vz: 0, pushing: false },
      ],
    },
    pelvis: { x: emergeX, y: emergeG - H * 0.40, z: emergeZ },
    pelvisVel: { x: 0, y: 0, z: 0 },
    smoothHeave: 0,
    smoothLeadX: 0,
    smoothLeadZ: 0,
    yaw: initialYaw,
    headingYaw: initialYaw,
    smoothSteerX: 0,
    smoothSteerZ: 0,
    activeRegionId: null,
    deathVariant: preferredDeathVariant || DEATH_VARIANTS[((seed >>> 0) % DEATH_VARIANTS.length)],
    deathSide: personality.bankSign,
    deathPitchSign: 1,
    deathStage: null,
    deathStageTime: 0,
    deathControl: { motorTorqueK: 1, balanceGainK: 1, jointStiffnessK: 1, jointLocked: false },
    deathAngle: 0,
    deathAngVel: 0,
    deathSettleT: 0,
    deathImpactFired: false,
    deathStartYaw: initialYaw,
    deathFallDir: { x: 1, z: 0 },
    deathImpactPos: { x: emergeX, y: emergeG, z: emergeZ },
    fallenBlend: 0,
    stanceYaw: initialYaw,
    targetChassisYaw: initialYaw,
    yawVel: 0,
    hipTwistTension: 0,
    rapierResistance: 0,
    capturePoint: { x: emergeX, z: emergeZ },
    pitch: -0.52,
    pitchVel: 0,
    roll: 0,
    rollVel: 0,
    headYaw: initialYaw,
    headYawVel: 0,
    headPitch: -0.45,
    headPitchVel: 0,
    muzzle: { x: emergeX, y: emergeG - H * 0.4, z: emergeZ },
    aimDir: { x: Math.sin(initialYaw), y: -0.35, z: Math.cos(initialYaw) },
    coreGlow: 0,
    chargeK: 0,
    coreCompressK: 0,
    podConverge: 0,
    gaitPhase: 0,
    speed: 0,
    paceMode: 'STRIDE',
    paceMul: 1.18,
    paceTimer: 4.5 + random() * 4.0,
    hornTimer: 16 + random() * 12,
    lastHornAge: -99,
    loadShift: 0,
    maxJointOmega: 0,
    maxLoadTorque: 0,
    activeStepLeg: -1,
    lastStepLeg: 2,
    legs,
    legLens: [L1, L2, L3],
    huntTarget: { x: emergeX + Math.sin(initialYaw) * (H * 1.8), z: emergeZ + Math.cos(initialYaw) * (H * 1.8) },
    attackPoint: { x: pickX, y: emergeG, z: pickZ },
    projectile: {
      active: false, id: 0,
      morphPhase: 'IDLE',
      x: 0, y: 0, z: 0,
      startX: 0, startY: 0, startZ: 0,
      vx: 0, vy: 0, vz: 0,
      dirX: 0, dirY: -1, dirZ: 0,
      radius: spec.projectileR || 4.2,
      baseRadius: spec.projectileR || 4.2,
      age: 0, releaseDur: 0.04, transitDur: 0.16, flightDur: 0.20, dist3: 100,
      tx: 0, ty: 0, tz: 0,
      stretch: 1, transScale: 1, taper: 0,
      wakeLen: 0, wakeEnv: 0, wakeFadeAge: 1, wakeFadeDur: 0.16,
    },
    activeRiftId: null,
    riftOpened: false,
    attacksDone: 0,
    attackCooldown: 0,
    roamBudget: minFirstRoam + (2.4 + random() * 2.4) * timeScale,
    observeScanAmp: 0.55 * personality.curiosity,
    observeScanFreq: 0.9 / timeScale,
    anomalyFired: false,
    strikesFired: 0,
    fractureFired: false,
    breachFired: false,
    settleFired: false,
    slipFired: false,
    hornFired: false,
    dischargeHoldDur: 9,
    personality,
    metrics: {
      steps: 0,
      minAnchoredDuringRoam: 3,
      recoilPeak: 0,
      maxFootSlip: 0,
      crushed: 0,
      lightningStrikes: 0,
      projectilesFired: 0,
      maxSegLenErr: 0,
      maxJointViolation: 0,
      maxPelvisTwist: 0,
      minFootAzSep: Math.PI,
    },
  };

  function setPhase(next, dur) {
    const prev = state.phase;
    if (prev === next) return;
    state.phase = next;
    state.phaseTime = 0;
    state.phaseDur = dur;
    onPhase?.(state, prev, next);
  }

  function pickNextTarget() {
    const margin = Math.min(580, Math.max(110, H * 1.05));
    const peers = getPeers();
    const spacing = spec.groupSpacing || H * 1.8;
    const refYaw = Number.isFinite(state.headingYaw) ? state.headingYaw : state.yaw;
    let bestScore = -Infinity;
    let bestX = state.pelvis.x;
    let bestZ = state.pelvis.z;
    let bestRegion = null;
    let found = false;

    // 1) Long-range straight cross-region corridor touring across Jakarta's spatial regions
    if (regionWaypoints.length) {
      if (state.activeRegionId) {
        const curDist = Math.hypot(state.huntTarget.x - state.pelvis.x, state.huntTarget.z - state.pelvis.z);
        if (curDist < Math.max(260, H * 1.6)) visitedRegions.add(state.activeRegionId);
      }
      if (visitedRegions.size >= regionWaypoints.length) visitedRegions.clear();
      for (let i = 0; i < regionWaypoints.length; i++) {
        const wp = regionWaypoints[i];
        if (!wp || !Number.isFinite(wp.x + wp.z)) continue;
        const cw = clampPos(wp.x, wp.z, margin);
        if (!isInside(cw.x, cw.z) || isRiftVoid(cw.x, cw.z)) continue;
        const dx = cw.x - state.pelvis.x, dz = cw.z - state.pelvis.z;
        const d = Math.hypot(dx, dz);
        if (d < Math.max(420, H * 2.0)) continue;
        const bear = Math.atan2(dx, dz);
        const align = Math.cos(wrapAngle(bear - refYaw));
        let sc = (visitedRegions.has(wp.id) ? 0 : 14) + align * 14.5 + (d <= 3600 ? 3.5 : 0) + random() * 1.4;
        for (let p = 0; p < peers.length; p++) {
          const peer = peers[p];
          if (!peer?.pelvis || peer.dead) continue;
          const pd = Math.hypot(cw.x - peer.pelvis.x, cw.z - peer.pelvis.z);
          if (pd < spacing) sc -= 8 * (1 - pd / spacing);
        }
        if (sc > bestScore) {
          bestScore = sc;
          bestX = cw.x;
          bestZ = cw.z;
          bestRegion = wp.id;
          found = true;
        }
      }
    }

    // 2) Fallback / test harness: bias strongly forward (±43 deg) for long straight marches; widen only if blocked by edge
    if (!found) {
      for (let pass = 0; pass < 2 && !found; pass++) {
        const spread = pass === 0 ? Math.PI * 0.30 : Math.PI * 1.9;
        for (let k = 0; k < 14; k++) {
          const ang = refYaw + (random() - 0.5) * spread;
          const dist = H * (2.6 + random() * 3.6);
          const cx = state.pelvis.x + Math.sin(ang) * dist;
          const cz = state.pelvis.z + Math.cos(ang) * dist;
          if (!isInside(cx, cz) || isRiftVoid(cx, cz) || waterAt(cx, cz)) continue;
          let sc = scoreTarget(cx, cz, state) + Math.cos(wrapAngle(ang - refYaw)) * 10.5 + random() * 1.0;
          for (let v = 0; v < visitedRifts.length; v++) {
            const vd = Math.hypot(cx - visitedRifts[v].x, cz - visitedRifts[v].z);
            if (vd < H * 1.1) sc -= 8 * (1 - vd / (H * 1.1));
          }
          for (let p = 0; p < peers.length; p++) {
            const peer = peers[p];
            if (!peer?.pelvis || peer.dead) continue;
            const pd = Math.hypot(cx - peer.pelvis.x, cz - peer.pelvis.z);
            if (pd < spacing) sc -= 6 * (1 - pd / spacing);
          }
          if (sc > bestScore) {
            bestScore = sc;
            bestX = cx;
            bestZ = cz;
            found = true;
          }
        }
      }
    }

    if (!found) {
      // Corner escape: steer cleanly toward slab center / clamped opposite bearing
      const fb = clampPos(state.pelvis.x - Math.sin(refYaw) * (H * 2.2), state.pelvis.z - Math.cos(refYaw) * (H * 2.2), margin);
      bestX = fb.x;
      bestZ = fb.z;
    } else {
      const clamped = clampPos(bestX, bestZ, margin);
      bestX = clamped.x;
      bestZ = clamped.z;
    }
    state.activeRegionId = bestRegion;
    state.huntTarget.x = bestX;
    state.huntTarget.z = bestZ;
  }

  function updateMuzzleAndAim(dt) {
    const fwdX = Math.sin(state.headYaw), fwdZ = Math.cos(state.headYaw);
    const cp = Math.cos(state.headPitch), sp = Math.sin(state.headPitch);
    state.aimDir.x = fwdX * cp;
    state.aimDir.y = sp;
    state.aimDir.z = fwdZ * cp;

    const hx = state.pelvis.x;
    const hy = state.pelvis.y + headOffsetY;
    const hz = state.pelvis.z;
    const muzzleDist = H * 0.098;
    state.muzzle.x = hx + state.aimDir.x * muzzleDist;
    state.muzzle.y = hy + state.aimDir.y * muzzleDist - H * 0.010;
    state.muzzle.z = hz + state.aimDir.z * muzzleDist;

    let desiredYaw = state.yaw;
    let desiredPitch = -0.24;
    if (state.phase === 'ATMOSPHERIC_ANOMALY' || state.phase === 'LIGHTNING' || state.phase === 'EMERGENCE') {
      desiredYaw = state.yaw + Math.sin(state.age * 0.8) * 0.16;
      desiredPitch = -0.58 + 0.34 * state.emergeK;
    } else if (state.phase === 'AWAKENING') {
      const u = clamp(state.phaseTime / Math.max(0.2, awakeningDur), 0, 1);
      desiredYaw = state.yaw + Math.sin(u * Math.PI * 2.1) * 0.82 * (1 - 0.25 * u);
      desiredPitch = -0.36 + 0.26 * Math.sin(u * Math.PI * 1.4);
    } else if (state.phase === 'OBSERVING') {
      const targetBear = Math.atan2(state.huntTarget.x - hx, state.huntTarget.z - hz);
      desiredYaw = targetBear + Math.sin(state.phaseTime * state.observeScanFreq + state.seed * 0.01) * state.observeScanAmp;
      desiredPitch = -0.28 + 0.16 * Math.cos(state.phaseTime * state.observeScanFreq * 0.72);
    } else if (state.phase === 'RECOVERY') {
      const atkBear = Math.atan2(state.attackPoint.x - hx, state.attackPoint.z - hz);
      desiredYaw = atkBear + Math.sin(state.phaseTime * state.observeScanFreq + state.seed * 0.01) * (state.observeScanAmp * 0.45);
      desiredPitch = -0.28 + 0.12 * Math.cos(state.phaseTime * state.observeScanFreq * 0.72);
    } else {
      let lookX = state.huntTarget.x, lookZ = state.huntTarget.z;
      let lookY = groundAt(lookX, lookZ) + H * 0.06;
      if (state.phase === 'CHARGING' || state.phase === 'SINGULARITY_DISCHARGE') {
        lookX = state.attackPoint.x;
        lookY = state.attackPoint.y + (state.phase === 'SINGULARITY_DISCHARGE' ? H * 0.04 : 2);
        lookZ = state.attackPoint.z;
      }
      const dx = lookX - hx, dy = lookY - hy, dz = lookZ - hz;
      const dh = Math.max(1, Math.hypot(dx, dz));
      desiredYaw = Math.atan2(dx, dz);
      desiredPitch = clamp(Math.atan2(dy, dh), -0.84, 0.28);
    }

    // Independent 360-deg rotary head turret: turns smoothly ahead of the 120-deg stepping chassis
    const headK = 14 / timeScale;
    const headD = 6.2 / Math.sqrt(timeScale);
    state.headYawVel += (wrapAngle(desiredYaw - state.headYaw) * headK - state.headYawVel * headD) * dt;
    state.headPitchVel += ((desiredPitch - state.headPitch) * headK - state.headPitchVel * headD) * dt;
    state.headYaw = wrapAngle(state.headYaw + state.headYawVel * dt);
    state.headPitch = clamp(state.headPitch + state.headPitchVel * dt, -0.92, 0.42);
  }

  /**
   * Exact Closed-Form 3-Link Constrained Biomechanical IK (zero lagging open-chain rubber swing):
   *   J0 (Hip Ball-Socket) --[L1]--> J1 (Upper Knee Hinge) --[L2]--> J2 (Reverse-Hock) --[L3]--> J3 (Ankle Piston)
   * Guarantees |J1-J0| === L1, |J2-J1| === L2, |J3-J2| === L3 (< 1e-4 m) and hard mechanical
   * joint angle limits across crouch, emergence, banking, stepping, and recoil. ZERO rope slack.
   */
  const _hip = { x: 0, y: 0, z: 0 };
  function solveConstrained3LinkIK(dt, crouchRatio, unfolding = false) {
    const safeDt = Math.max(1e-4, dt);
    let frameMaxOmega = 0;
    let frameMaxTorque = 0;

    for (let i = 0; i < 3; i++) {
      const L = legs[i];
      hipWorld(i, _hip);
      const ax = L.x, ay = L.y + ankleOffY, az = L.z;
      const nomYaw = state.yaw + LEG_ANGLES[i];

      // 1) Swing-plane azimuth clamped to mechanical hip abduction stops
      const dxH = ax - _hip.x, dzH = az - _hip.z;
      const rawHoriz = Math.hypot(dxH, dzH);
      const rawAz = rawHoriz > 1e-3 ? wrapAngle(Math.atan2(dxH, dzH) - nomYaw) : 0;
      const azTarget = clamp(rawAz, LEG_JOINT_LIMITS.azMin, LEG_JOINT_LIMITS.azMax);

      // Always solve IK directly inside the exact target swing plane so the knee NEVER twists sideways out of plane!
      const azWorld = nomYaw + azTarget;
      const rx = Math.sin(azWorld), rz = Math.cos(azWorld);
      L.planeDir.x = rx;
      L.planeDir.z = rz;

      // 2) Project target ankle into leg's vertical swing plane (r, y)
      const rA = Math.max(H * 0.04, dxH * rx + dzH * rz);
      const yA = ay - _hip.y;
      const chord = Math.hypot(rA, yA);

      // 3) Firm mechanical reverse-hock tarsus inclination (rigid near-vertical lower strut, zero floppy swing kick!)
      const compress = clamp(1 - chord / (legLen * 0.86), 0, 1) + crouchRatio * 0.14;
      const tarsusTilt = clamp(0.10 + 0.15 * compress + (unfolding ? 0.10 : 0), 0.06, 0.30);
      const dr3 = Math.sin(tarsusTilt) * L3;
      const dy3 = -Math.cos(tarsusTilt) * L3;
      const r2 = rA - dr3;
      const y2 = yA - dy3;

      // 4) Closed-form 2-bone analytical IK for Femur L1 & Tibia L2 (outward-upward knee pole)
      const minD12 = Math.abs(L2 - L1) + legLen * 0.015;
      const maxD12 = (L1 + L2) * 0.994;
      const d12 = clamp(Math.hypot(r2, y2), minD12, maxD12);
      const alpha = Math.atan2(y2, r2);
      const cosBeta = clamp((L1 * L1 + d12 * d12 - L2 * L2) / (2 * L1 * d12), -1, 1);
      const beta = Math.acos(cosBeta);

      // Hip elevation target with outward-bowed knee pole
      const rawEl = alpha + beta;
      const elTarget = clamp(rawEl, LEG_JOINT_LIMITS.elMin, LEG_JOINT_LIMITS.elMax);
      // Solve tibia angle from knee J1t -> hock J2t
      const j1rT = Math.cos(elTarget) * L1;
      const j1yT = Math.sin(elTarget) * L1;
      const theta2T = Math.atan2(y2 - j1yT, r2 - j1rT);
      const kneeTarget = clamp(wrapAngle(elTarget - theta2T), LEG_JOINT_LIMITS.kneeMin, LEG_JOINT_LIMITS.kneeMax);
      const theta3T = Math.atan2(dy3, dr3);
      const hockTarget = clamp(wrapAngle(theta3T - (elTarget - kneeTarget)), LEG_JOINT_LIMITS.hockMin, LEG_JOINT_LIMITS.hockMax);

      const prevAz = L.q.az, prevEl = L.q.el, prevKnee = L.q.knee, prevHock = L.q.hock;
      const closedChain = L.anchored || unfolding || state.phase === 'EMERGENCE' || state.phase === 'ATMOSPHERIC_ANOMALY' || state.phase === 'LIGHTNING';

      if (closedChain) {
        // Planted closed-chain IK: guarantees 0.000 m ankle drift & exact ground lock under full load.
        L.q.az = azTarget;
        L.q.el = elTarget;
        L.q.knee = kneeTarget;
        L.q.hock = hockTarget;
        L.qd.az = clamp(wrapAngle(L.q.az - prevAz) / safeDt, -8, 8);
        L.qd.el = clamp((L.q.el - prevEl) / safeDt, -8, 8);
        L.qd.knee = clamp((L.q.knee - prevKnee) / safeDt, -10, 10);
        L.qd.hock = clamp((L.q.hock - prevHock) / safeDt, -10, 10);
      } else {
        // Torque-limited critically-damped PD joint motor actuation during airborne swing,
        // smoothly closing to exact IK through late APPROACH so touchdown lands flush with 0 snap.
        const mTorqueK = state.phase === 'DYING' && state.deathControl ? Math.max(0.32, state.deathControl.motorTorqueK) : 1.0;
        const wN = (17.5 * Math.sqrt(mTorqueK)) / Math.sqrt(timeScale);
        const kp = wN * wN;
        const kd = 2 * 0.96 * wN;
        const tauMax = (115 * mTorqueK) / timeScale;
        const lockU = L.cycle === 'APPROACH' ? smooth(clamp((L.cycleT - 0.28) / 0.64, 0, 1)) : 0;
        const drive = (cur, vel, tgt, lo, hi, wrap) => {
          const err = wrap ? wrapAngle(tgt - cur) : (tgt - cur);
          const acc = clamp(kp * err - kd * vel, -tauMax, tauMax);
          const nv = clamp(vel + acc * safeDt, -10, 10);
          let nq = cur + nv * safeDt;
          if (lockU > 0) nq = wrap ? wrapAngle(nq + wrapAngle(tgt - nq) * lockU) : (nq + (tgt - nq) * lockU);
          if (nq < lo) { nq = lo; return [nq, 0]; }
          if (nq > hi) { nq = hi; return [nq, 0]; }
          return [nq, nv];
        };
        [L.q.az, L.qd.az] = drive(L.q.az, L.qd.az, azTarget, LEG_JOINT_LIMITS.azMin, LEG_JOINT_LIMITS.azMax, true);
        [L.q.el, L.qd.el] = drive(L.q.el, L.qd.el, elTarget, LEG_JOINT_LIMITS.elMin, LEG_JOINT_LIMITS.elMax, false);
        [L.q.knee, L.qd.knee] = drive(L.q.knee, L.qd.knee, kneeTarget, LEG_JOINT_LIMITS.kneeMin, LEG_JOINT_LIMITS.kneeMax, false);
        [L.q.hock, L.qd.hock] = drive(L.q.hock, L.qd.hock, hockTarget, LEG_JOINT_LIMITS.hockMin, LEG_JOINT_LIMITS.hockMax, false);
      }

      // Bounded XPBD flexural compliance (<= 1.4% legLen): stiff spring-steel tension response to impact & load transfer, zero noodle wiggle!
      const dLoad = (L.load - (L.prevLoad ?? L.load)) / safeDt;
      L.prevLoad = L.load;
      const kFlex = 148 / (timeScale * timeScale);
      const cFlex = 2 * 0.94 * Math.sqrt(kFlex);
      const resistFlex = L.anchored ? 0 : (state.rapierResistance || 0) * 0.005;
      const flexTarget = clamp((L.load - 0.33) * 0.011 + state.hipTwistTension * 0.004 + resistFlex + (L.spasmFlex || 0), -0.010, 0.012);
      L.flexVel += ((flexTarget - L.flexDisp) * kFlex - L.flexVel * cFlex + clamp(dLoad * 0.003, -0.06, 0.06)) * safeDt;
      L.flexDisp = clamp(L.flexDisp + L.flexVel * safeDt, -0.014, 0.014);
      L.spasmFlex = (L.spasmFlex || 0) * Math.exp(-safeDt * 10);

      // 5) Exact Forward Kinematics from clamped joint angles -> invariant rigid bone lengths (L1, L2, L3)
      const fkAz = nomYaw + L.q.az;
      const frx = Math.sin(fkAz), frz = Math.cos(fkAz);
      L.planeDir.x = frx;
      L.planeDir.z = frz;

      const t1 = L.q.el;
      const t2 = t1 - L.q.knee;
      const t3 = t2 + L.q.hock;

      const j0 = L.joints.j0, j1 = L.joints.j1, j2 = L.joints.j2, j3 = L.joints.j3;
      const pj = L.prevJoints;
      pj.j1.x = j1.x; pj.j1.y = j1.y; pj.j1.z = j1.z;
      pj.j2.x = j2.x; pj.j2.y = j2.y; pj.j2.z = j2.z;
      pj.j3.x = j3.x; pj.j3.y = j3.y; pj.j3.z = j3.z;
      j0.x = _hip.x; j0.y = _hip.y; j0.z = _hip.z;

      const r1 = Math.cos(t1) * L1, y1 = Math.sin(t1) * L1;
      j1.x = j0.x + frx * r1; j1.y = j0.y + y1; j1.z = j0.z + frz * r1;

      const r2f = Math.cos(t2) * L2, y2f = Math.sin(t2) * L2;
      j2.x = j1.x + frx * r2f; j2.y = j1.y + y2f; j2.z = j1.z + frz * r2f;

      const r3f = Math.cos(t3) * L3, y3f = Math.sin(t3) * L3;
      j3.x = j2.x + frx * r3f; j3.y = j2.y + y3f; j3.z = j2.z + frz * r3f;

      // Exact segment length & joint stop telemetry
      const e1 = Math.abs(Math.hypot(j1.x - j0.x, j1.y - j0.y, j1.z - j0.z) - L1);
      const e2 = Math.abs(Math.hypot(j2.x - j1.x, j2.y - j1.y, j2.z - j1.z) - L2);
      const e3 = Math.abs(Math.hypot(j3.x - j2.x, j3.y - j2.y, j3.z - j2.z) - L3);
      state.metrics.maxSegLenErr = Math.max(state.metrics.maxSegLenErr, e1, e2, e3);

      // 6) Restored 4-view turnaround tensioned cubic-Bezier curve locked strictly to the leg's vertical swing plane (frx, 0, frz):
      //    steep narrow downward exit from hip hub -> graceful outward S-bow flare -> sleek tapered vertical descent into ankle clevis.
      //    Driven by fixed-length IK compression + bounded XPBD flexural compliance (|flexDisp| <= 1.4% legLen).
      const bz = L.bezier;
      bz.p0.x = j0.x; bz.p0.y = j0.y; bz.p0.z = j0.z;
      const footAnkleX = L.x, footAnkleY = L.y + ankleOffY, footAnkleZ = L.z;
      bz.p3.x = footAnkleX; bz.p3.y = footAnkleY; bz.p3.z = footAnkleZ;

      const drPlane = Math.max(H * 0.02, (footAnkleX - j0.x) * frx + (footAnkleZ - j0.z) * frz);
      const dyPlane = footAnkleY - j0.y;
      const flexComp = clamp(compress, 0, 1);
      const swingU = L.anchored ? 0 : clamp(L.airFrac ?? 0, 0, 1);
      const targetFold = L.anchored ? 0 : Math.sin(swingU * Math.PI) * 0.34;
      L.smoothSwingFold += (targetFold - L.smoothSwingFold) * Math.min(1, safeDt * 12.0);
      const swingFold = L.smoothSwingFold;
      const ikKneeOut = Math.max(0, r1 - drPlane * 0.34) * 0.16 + legLen * (0.036 * (flexComp + swingFold) + L.flexDisp);
      // Standing & swinging turnaround S-arch: armored hip exit -> dynamic flexing knee bow -> crisp vertical spear descent
      const c1R = drPlane * 0.10 + ikKneeOut * 0.24;
      const c1Y = dyPlane * (0.32 - 0.18 * (flexComp + swingFold));
      const c2R = drPlane * 1.02 + ikKneeOut * 0.42;
      const c2Y = dyPlane * (0.44 - 0.18 * (flexComp + swingFold));
      const sp1x = j0.x + frx * c1R, sp1y = j0.y + c1Y, sp1z = j0.z + frz * c1R;
      const sp2x = j0.x + frx * c2R, sp2y = j0.y + c2Y, sp2z = j0.z + frz * c2R;

      // C1-continuous curved-leg emergence arch: punches upward with a high predatory knee arc BEFORE body rises,
      // then glides seamlessly into the standing S-arch during SELF_LIFT (ZERO boolean snap on landing or lift-off!).
      const isEmerg = state.phase === 'EMERGENCE' || state.phase === 'ATMOSPHERIC_ANOMALY' || state.phase === 'LIGHTNING';
      const targetArch = isEmerg
        ? (L.anchored ? (1 - smooth(clamp((j0.y - (L.y + H * 0.04)) / (H * 0.42), 0, 1))) : 1.0)
        : 0.0;
      L.emergeArchBlend += (targetArch - L.emergeArchBlend) * Math.min(1, safeDt * 12.0);
      if (!isEmerg && L.emergeArchBlend < 1e-4) L.emergeArchBlend = 0;
      const ab = clamp(L.emergeArchBlend, 0, 1);
      if (ab > 0.001) {
        const ep = L.anchored ? 1.0 : smooth(clamp(L.emergeProg || 0, 0, 1));
        const liftArchK = smooth(clamp(ep / 0.62, 0, 1));
        const gRef = Math.max(L.y, state.emergeSite.y);
        const archPeakY = Math.max(footAnkleY + H * 0.08, gRef - H * 0.02 + liftArchK * H * 0.36);
        const bowOut = legLen * (0.095 - 0.045 * ep);
        const ep1x = j0.x + (L.x - j0.x) * 0.42 + frx * bowOut;
        const ep1y = archPeakY;
        const ep1z = j0.z + (L.z - j0.z) * 0.42 + frz * bowOut;
        const ep2x = L.x - frx * (legLen * 0.025);
        const ep2y = footAnkleY + H * (0.14 + 0.06 * (1 - ep));
        const ep2z = L.z - frz * (legLen * 0.025);
        bz.p1.x = sp1x + (ep1x - sp1x) * ab;
        bz.p1.y = sp1y + (ep1y - sp1y) * ab;
        bz.p1.z = sp1z + (ep1z - sp1z) * ab;
        bz.p2.x = sp2x + (ep2x - sp2x) * ab;
        bz.p2.y = sp2y + (ep2y - sp2y) * ab;
        bz.p2.z = sp2z + (ep2z - sp2z) * ab;
      } else {
        bz.p1.x = sp1x; bz.p1.y = sp1y; bz.p1.z = sp1z;
        bz.p2.x = sp2x; bz.p2.y = sp2y; bz.p2.z = sp2z;
      }

      // Mechanical audio & swept collision telemetry
      const jOm = Math.max(Math.abs(L.qd.az), Math.abs(L.qd.el), Math.abs(L.qd.knee), Math.abs(L.qd.hock));
      L.jointOmegaMax = jOm;
      const twistLoad = L.anchored ? state.hipTwistTension * 0.55 : 0;
      L.loadTorque = clamp((L.load * (1 + 0.45 * compress + 0.35 * jOm) + twistLoad) * loadK, 0, 2.5);
      if (jOm > frameMaxOmega) frameMaxOmega = jOm;
      if (L.loadTorque > frameMaxTorque) frameMaxTorque = L.loadTorque;
      L.conduitPulse = Math.max(0, L.conduitPulse - safeDt * (1.2 / timeScale));

      if (!state.submerged && onLegSweep && !L.anchored && (L.cycle === 'LIFT' || L.cycle === 'SWING' || L.cycle === 'APPROACH')) {
        onLegSweep(state, L);
      }
    }
    state.maxJointOmega = frameMaxOmega;
    state.maxLoadTorque = frameMaxTorque;
  }

  function legSupportWeight(L) {
    if (!L.anchored) return 0;
    if (L.cycle === 'UNLOAD') return 1.0 - 0.94 * smooth(L.cycleT);
    if (L.cycle === 'CONTACT') return 0.06;
    if (L.cycle === 'WEIGHT_TRANSFER') return 0.06 + 0.94 * smooth(L.cycleT);
    return 1.0;
  }

  function computeStanceFrame() {
    // Anchor implied chassis yaw to the 3-foot geometric centroid (invariant to pelvis lateral sway/weight shift!)
    let footCx = 0, footCz = 0;
    for (let i = 0; i < 3; i++) { footCx += legs[i].x; footCz += legs[i].z; }
    footCx /= 3; footCz /= 3;

    let sumSin = 0, sumCos = 0, sumW = 0;
    let lo = -Math.PI, hi = Math.PI;
    let count = 0;
    for (let i = 0; i < 3; i++) {
      const L = legs[i];
      if (!L.anchored) continue;
      count++;
      const dx = L.x - footCx, dz = L.z - footCz;
      if (dx * dx + dz * dz < 16) continue;
      const imp = Math.atan2(dx, dz) - LEG_ANGLES[i];
      const rel = wrapAngle(imp - state.yaw);
      const w = legSupportWeight(L);
      sumSin += Math.sin(rel) * w;
      sumCos += Math.cos(rel) * w;
      sumW += w;
      if (w >= 0.45) {
        lo = Math.max(lo, rel - MAX_ANCHORED_TWIST);
        hi = Math.min(hi, rel + MAX_ANCHORED_TWIST);
      }
    }
    const stanceYaw = sumW > 1e-4 ? wrapAngle(state.yaw + Math.atan2(sumSin, sumCos)) : state.yaw;
    if (lo > hi) {
      const stRel = wrapAngle(stanceYaw - state.yaw);
      lo = stRel - 0.08; hi = stRel + 0.08;
    }
    return { stanceYaw, lo, hi, count, footCx, footCz };
  }

  function stepLocomotion(dt, desiredVelX, desiredVelZ, desiredYaw, stanceMul, crouchOffset, opts = null) {
    const paceK = clamp((state.paceMul || 1.0) * (ALIEN_TUNING.walkSpeedMul || 1.0), 0.45, 3.8);
    const frame = computeStanceFrame();
    const stanceYaw = frame.stanceYaw;
    state.stanceYaw = stanceYaw;

    // 120-deg radially symmetric tripod chassis: never pirouettes 180 deg in place!
    // The head turret rotates freely; the 3-legged chassis only shifts up to ±60 deg via discrete pivot steps.
    const targetChassisYaw = nearestSymmetricYaw(desiredYaw, stanceYaw, state.targetChassisYaw);
    state.targetChassisYaw = targetChassisYaw;
    const turnErr = wrapAngle(targetChassisYaw - stanceYaw);

    // Hard ground-locked pelvis yaw: stay locked during straight marches; only pre-torque when turnErr passes pivot gate!
    const pivotGate = opts?.pivotTrigger ?? 0.56;
    const preTorque = Math.abs(turnErr) > pivotGate * 0.65 ? clamp(turnErr * 0.14, -0.075, 0.075) : 0;
    const yawEq = wrapAngle(stanceYaw + preTorque);
    const kYaw = 28 / (timeScale * timeScale);
    const cYaw = 2 * 0.94 * Math.sqrt(kYaw);
    const yawAcc = clamp(wrapAngle(yawEq - state.yaw) * kYaw - state.yawVel * cYaw, -3.2 / timeScale, 3.2 / timeScale);
    state.yawVel = clamp(state.yawVel + yawAcc * dt, -maxTurnRate * 1.4, maxTurnRate * 1.4);
    let nextRel = state.yawVel * dt;
    if (frame.count >= 2) {
      if (nextRel < frame.lo) { nextRel = frame.lo; if (state.yawVel < 0) state.yawVel = 0; }
      if (nextRel > frame.hi) { nextRel = frame.hi; if (state.yawVel > 0) state.yawVel = 0; }
    }
    // Rate-limit single-tick yaw delta so lifting/landing a foot can never snap the pelvis in 1 frame
    const maxTickYaw = maxTurnRate * 1.8 * dt;
    nextRel = clamp(nextRel, -maxTickYaw, maxTickYaw);
    state.yaw = wrapAngle(state.yaw + nextRel);
    const twistNow = Math.abs(wrapAngle(state.yaw - stanceYaw));
    state.hipTwistTension = clamp(twistNow / 0.14, 0, 1);
    if (frame.count >= 2) state.metrics.maxPelvisTwist = Math.max(state.metrics.maxPelvisTwist, twistNow);

    // Momentum-aware turn braking: decelerate smoothly before pivoting sharply instead of crab-running sideways
    const rawSpeed = Math.hypot(desiredVelX, desiredVelZ);
    let effVx = desiredVelX, effVz = desiredVelZ;
    if (rawSpeed > 0.5) {
      const turnThrottle = clamp(1 - (Math.abs(turnErr) - 0.42) / 0.85, 0.38, 1.0);
      const curSpd = Math.hypot(state.pelvisVel.x, state.pelvisVel.z);
      let velAlign = 1.0;
      if (curSpd > 3.0) {
        const dotM = (state.pelvisVel.x * desiredVelX + state.pelvisVel.z * desiredVelZ) / (curSpd * rawSpeed);
        velAlign = clamp(0.68 + 0.32 * dotM, 0.42, 1.0);
      }
      const scaleV = turnThrottle * velAlign;
      effVx *= scaleV;
      effVz *= scaleV;
    }

    // Choreographed variable-pace stride cadence (STALK = deliberate & ominous, SURGE = fast predatory stomping!)
    const cadence = (baseSwingDur / Math.pow(paceK, 0.72)) * (opts?.cadenceMul ?? 1.0);
    const unloadDur = Math.max(0.09, cadence * 0.19);
    const liftDur = Math.max(0.07, cadence * 0.15);
    const swingPhaseDur = Math.max(0.16, cadence * 0.50);
    const approachDur = Math.max(0.08, cadence * 0.18);
    const transferDur = Math.max(0.09, cadence * 0.18);

    // Advance active stepping leg through the 7-stage lifecycle with deliberate anticipation & slamming impact:
    // SUPPORT -> UNLOAD -> LIFT -> SWING -> APPROACH -> CONTACT -> WEIGHT_TRANSFER -> SUPPORT
    let stepDip = 0;
    if (state.activeStepLeg >= 0) {
      const L = legs[state.activeStepLeg];
      L.prevY = L.y;
      if (L.cycle === 'UNLOAD') {
        L.cycleT += dt / unloadDur;
        const u = clamp(L.cycleT, 0, 1);
        L.load = Math.max(0.02, 0.33 * (1 - u));
        state.loadShift = smooth(u);
        // Preparatory weight-shift crouch dip right before breaking ground suction
        stepDip = -H * 0.008 * Math.sin(u * Math.PI);
        L.footPitch = 0.04 * u;
        if (L.cycleT >= 1) {
          L.cycle = 'LIFT';
          L.cycleT = 0;
          L.airTime = 0;
          L.airDur = Math.max(0.32, liftDur + swingPhaseDur + approachDur);
          L.airFrac = 0;
          L.anchored = false;
          L.load = 0;
          L.startX = L.x; L.startY = L.y; L.startZ = L.z;
          L.apexY = computeSwingApex(L.startX, L.startY, L.startZ, L.goalX, L.goalY, L.goalZ) + (paceK > 1.45 ? H * 0.03 : 0);
          onLegLift?.(state, L.idx, L.x, L.y, L.z);
        }
      } else if (L.cycle === 'LIFT' || L.cycle === 'SWING' || L.cycle === 'APPROACH') {
        // Unified C2-smooth pendulum/ballistic airborne arc across LIFT -> SWING -> APPROACH (zero mid-air dead stops!)
        const airDur = L.airDur || Math.max(0.32, liftDur + swingPhaseDur + approachDur);
        L.airTime = (L.airTime || 0) + dt;
        const sAir = clamp(L.airTime / airDur, 0, 1);
        L.airFrac = sAir;
        const hU = sAir * sAir * sAir * (sAir * (sAir * 6 - 15) + 10); // C2 quintic smootherstep (zero jerk at takeoff/plant)
        L.x = L.startX + (L.goalX - L.startX) * hU;
        L.z = L.startZ + (L.goalZ - L.startZ) * hU;
        if (sAir > 0.72) L.goalY = groundAt(L.goalX, L.goalZ);
        const baseLine = L.startY + (L.goalY - L.startY) * hU;
        const archH = Math.max(H * 0.075, L.apexY - baseLine);
        // Skewed ballistic parabola: crisp upward breakaway -> soaring stride apex -> accelerating heavy spear-downward slam
        const vArc = Math.sin(Math.pow(sAir, 0.84) * Math.PI);
        let nextY = baseLine + archH * vArc;
        if (sAir > 0.06 && sAir < 0.94) nextY = Math.max(nextY, groundAt(L.x, L.z) + H * 0.012);
        L.y = nextY;
        const goalBear = Math.atan2(L.goalX - state.pelvis.x, L.goalZ - state.pelvis.z);
        L.footYaw = wrapAngle(L.footYaw + wrapAngle(goalBear - L.footYaw) * Math.min(1, dt * (5.5 + 5.0 * sAir)));
        L.footPitch = 0.14 * Math.sin(sAir * Math.PI) * (1 - 1.3 * sAir);
        if (sAir < 0.18) {
          L.cycle = 'LIFT';
          L.cycleT = sAir / 0.18;
        } else if (sAir < 0.78) {
          L.cycle = 'SWING';
          L.cycleT = (sAir - 0.18) / 0.60;
        } else if (sAir < 1) {
          L.cycle = 'APPROACH';
          L.cycleT = (sAir - 0.78) / 0.22;
        } else {
          L.cycle = 'CONTACT';
          L.cycleT = 0;
          L.airFrac = 0;
          L.x = L.lockX = L.goalX;
          L.z = L.lockZ = L.goalZ;
          L.y = L.lockY = groundAt(L.x, L.z);
          L.footPitch = 0;
          L.anchored = true;
          L.vy = Math.min(-6 * paceK, (L.y - L.prevY) / Math.max(0.016, dt));
          sampleNormal(L.x, L.z, L.normal);
          L.conduitPulse = 1.0;
          state.metrics.steps++;
          // Heavy body compression + directional weight-transfer roll/pitch kick + stiff XPBD flexural shock!
          const hitImp = Math.min(12, H * 0.028 * Math.sqrt(paceK));
          state.pelvisVel.y -= hitImp;
          L.flexVel += clamp(0.085 * Math.sqrt(paceK), 0.04, 0.14);
          const rgtX0 = Math.cos(state.yaw), rgtZ0 = -Math.sin(state.yaw);
          const fwdX0 = Math.sin(state.yaw), fwdZ0 = Math.cos(state.yaw);
          const sideSign = ((L.x - state.pelvis.x) * rgtX0 + (L.z - state.pelvis.z) * rgtZ0) / Math.max(10, stanceR);
          const fwdSign = ((L.x - state.pelvis.x) * fwdX0 + (L.z - state.pelvis.z) * fwdZ0) / Math.max(10, stanceR);
          state.rollVel -= sideSign * 0.042 * Math.sqrt(paceK);
          state.pitchVel += fwdSign * 0.036 * Math.sqrt(paceK);
          onFootContact?.({
            unitId: state.id,
            seed: state.seed,
            leg: L.idx,
            time: state.age,
            x: L.x, y: L.y, z: L.z,
            bodyX: state.pelvis.x, bodyZ: state.pelvis.z,
            nx: L.normal.x, ny: L.normal.y, nz: L.normal.z,
            yaw: L.footYaw,
            padR,
            lobes: 3,
            vy: L.vy,
            load: massKt * 1000 * 0.48,
            loadK,
            material: surfaceAt(L.x, L.z),
            duration: baseSwingDur * 2.1,
            crushed: [],
            scaleK,
            H,
          });
        }
      } else if (L.cycle === 'CONTACT') {
        L.cycle = 'WEIGHT_TRANSFER';
        L.cycleT = 0;
      } else if (L.cycle === 'WEIGHT_TRANSFER') {
        L.cycleT += dt / transferDur;
        L.load = 0.33 + 0.25 * Math.sin(clamp(L.cycleT, 0, 1) * Math.PI);
        state.loadShift = Math.max(0, 1 - clamp(L.cycleT, 0, 1));
        if (L.cycleT >= 1) {
          L.cycle = 'SUPPORT';
          L.cycleT = 0;
          L.load = 0.33;
          state.lastStepLeg = L.idx;
          state.activeStepLeg = -1;
          state.loadShift = 0;
        }
      }
      L.vy = (L.y - L.prevY) / Math.max(0.016, dt);
    } else if (!opts?.lockFeet) {
      // Capture-Point predictive footstep planner (Hof 2005 LIPM) with strict anti-crossing sector bounds!
      const speed = Math.hypot(effVx, effVz);
      const hCom = Math.max(24, state.pelvis.y - groundAt(state.pelvis.x, state.pelvis.z));
      const omega0 = Math.sqrt(9.81 / hCom);
      let cpDx = state.pelvisVel.x / omega0;
      let cpDz = state.pelvisVel.z / omega0;
      const cpLen = Math.hypot(cpDx, cpDz);
      const cpMax = stanceR * 0.65;
      if (cpLen > cpMax) { cpDx *= cpMax / cpLen; cpDz *= cpMax / cpLen; }
      const capX = state.pelvis.x + cpDx;
      const capZ = state.pelvis.z + cpDz;
      state.capturePoint.x = capX;
      state.capturePoint.z = capZ;

      const leadT = speed > 0.5 ? cadence * (0.86 + 0.18 * Math.min(1, paceK - 0.8)) : 0;
      const projX = speed > 0.5 ? (state.pelvis.x + effVx * leadT * 0.78 + cpDx * 0.22) : state.pelvis.x;
      const projZ = speed > 0.5 ? (state.pelvis.z + effVz * leadT * 0.78 + cpDz * 0.22) : state.pelvis.z;
      const stepYaw = wrapAngle(stanceYaw + clamp(turnErr, -MAX_STEP_YAW, MAX_STEP_YAW));
      const pivotTrigger = opts?.pivotTrigger ?? 0.56;
      const needsPivot = Math.abs(turnErr) > pivotTrigger;
      const triggerDist = H * (speed > 0.5 ? (0.088 + 0.026 * Math.min(1.5, paceK - 0.6)) : 0.072);

      let worstLeg = -1, worstScore = 0;
      for (let i = 0; i < 3; i++) {
        const L = legs[i];
        const off = footBaseOffset(i, stepYaw, stanceMul);
        const d = Math.hypot(projX + off.x - L.x, projZ + off.z - L.z);
        const curAz = Math.atan2(L.x - state.pelvis.x, L.z - state.pelvis.z);
        const azErr = Math.abs(wrapAngle(stepYaw + LEG_ANGLES[i] - curAz));
        const azScore = needsPivot ? azErr * stanceR * 1.15 : 0;
        const score = Math.max(d > triggerDist ? d : 0, azErr > pivotTrigger * 0.72 && needsPivot ? azScore : 0);
        const bias = i === state.lastStepLeg ? 0.68 : 1.0;
        if (score * bias > worstScore) {
          worstScore = score * bias;
          worstLeg = i;
        }
      }
      const prefLeg = opts?.preferStepLeg ?? -1;
      if (prefLeg >= 0 && prefLeg < 3 && legs[prefLeg].anchored) {
        worstLeg = prefLeg;
        worstScore = Math.max(worstScore, triggerDist + 1);
      }
      if (worstLeg >= 0) {
        const L = legs[worstLeg];
        const off = footBaseOffset(worstLeg, stepYaw, stanceMul);
        const sMul = opts?.stepShortMul ?? 1.0;
        const sLat = opts?.stepErrLat ?? 0;
        const rgtS = Math.cos(stepYaw), rgtSz = -Math.sin(stepYaw);
        const tgtX = state.pelvis.x + (projX + off.x - state.pelvis.x) * sMul + rgtS * sLat;
        const tgtZ = state.pelvis.z + (projZ + off.z - state.pelvis.z) * sMul + rgtSz * sLat;
        const spot = resolveFootSpot(tgtX, tgtZ);
        let gx = spot.x, gz = spot.z;

        // Enforce strict anti-crossing angular sector bounds around projected hip center (projX, projZ)
        // so forward steps stride cleanly ahead without pulling backward, while tower avoidance never crosses sectors!
        const nomAz = wrapAngle(stepYaw + LEG_ANGLES[worstLeg]);
        const dxG = gx - projX, dzG = gz - projZ;
        let rG = Math.hypot(dxG, dzG);
        let gAz = rG > 1 ? Math.atan2(dxG, dzG) : nomAz;
        gAz = wrapAngle(nomAz + clamp(wrapAngle(gAz - nomAz), -0.34, 0.34));
        rG = clamp(rG, stanceR * 0.76, stanceR * 1.32);
        gx = projX + Math.sin(gAz) * rG;
        gz = projZ + Math.cos(gAz) * rG;

        // Also enforce minimum angular separation from the two standing feet around current pelvis
        const pdx = gx - state.pelvis.x, pdz = gz - state.pelvis.z;
        let pr = Math.hypot(pdx, pdz);
        let pAz = pr > 1 ? Math.atan2(pdx, pdz) : nomAz;
        for (let oi = 0; oi < 3; oi++) {
          if (oi === worstLeg) continue;
          const O = legs[oi];
          const oAz = Math.atan2(O.x - state.pelvis.x, O.z - state.pelvis.z);
          const diff = wrapAngle(pAz - oAz);
          if (Math.abs(diff) < MIN_FOOT_AZ_SEP) {
            pAz = wrapAngle(oAz + (diff >= 0 ? 1 : -1) * MIN_FOOT_AZ_SEP);
          }
        }
        pr = clamp(pr, stanceR * 0.62, legLen * 0.80);
        const cFoot = clampPos(state.pelvis.x + Math.sin(pAz) * pr, state.pelvis.z + Math.cos(pAz) * pr, Math.max(12, padR + 8));
        gx = cFoot.x;
        gz = cFoot.z;

        if (Math.hypot(gx - L.x, gz - L.z) > Math.max(4.0, H * 0.024)) {
          L.goalX = gx; L.goalY = groundAt(gx, gz); L.goalZ = gz;
          L.cycle = 'UNLOAD';
          L.cycleT = 0;
          state.activeStepLeg = worstLeg;
        }
      }
    }

    // Hard foot-locking (ZERO horizontal sliding AND ZERO foot-yaw skating while anchored!)
    const anchoredLegs = [];
    let supX = 0, supY = 0, supZ = 0, supCount = 0;
    for (let i = 0; i < 3; i++) {
      const L = legs[i];
      if (L.anchored) {
        const slip = Math.hypot(L.x - L.lockX, L.z - L.lockZ);
        state.metrics.maxFootSlip = Math.max(state.metrics.maxFootSlip, slip);
        L.x = L.lockX;
        L.z = L.lockZ;
        L.y = L.lockY = groundAt(L.x, L.z);
        if (L.cycle !== 'UNLOAD') L.footPitch = 0;
        const w = legSupportWeight(L);
        supX += L.x * w; supY += L.y * w; supZ += L.z * w; supCount += w;
        anchoredLegs.push(L);
      }
    }
    const anchoredCount = anchoredLegs.length;
    if (state.phase === 'ROAMING' || state.phase === 'OBSERVING' || state.phase === 'CHARGING') {
      state.metrics.minAnchoredDuringRoam = Math.min(state.metrics.minAnchoredDuringRoam, anchoredCount);
      for (let i = 0; i < 3; i++) {
        for (let j = i + 1; j < 3; j++) {
          const ai = Math.atan2(legs[i].x - frame.footCx, legs[i].z - frame.footCz);
          const aj = Math.atan2(legs[j].x - frame.footCx, legs[j].z - frame.footCz);
          state.metrics.minFootAzSep = Math.min(state.metrics.minFootAzSep, Math.abs(wrapAngle(ai - aj)));
        }
      }
    }

    // Dynamic Balance Controller:
    // - 3-leg stance: shift CoM smoothly toward the remaining 2-leg edge during UNLOAD weight transfer.
    // - 2-leg stance: project Capture Point onto the live support line segment F_a--F_b and permit a bounded
    //   dynamic forward-fall lean across the pivot line (never relying on a naive static 2-point centroid!).
    const invSup = supCount > 0 ? 1 / supCount : 1;
    let comX = supX * invSup;
    let comY = supY * invSup;
    let comZ = supZ * invSup;
    const hComNow = Math.max(24, state.pelvis.y - comY);
    const omega0 = Math.sqrt(9.81 / hComNow);
    let bCpX = state.pelvisVel.x / omega0, bCpZ = state.pelvisVel.z / omega0;
    const bCpL = Math.hypot(bCpX, bCpZ);
    if (bCpL > stanceR * 0.65) { bCpX *= (stanceR * 0.65) / bCpL; bCpZ *= (stanceR * 0.65) / bCpL; }
    const capX = state.pelvis.x + bCpX;
    const capZ = state.pelvis.z + bCpZ;
    state.capturePoint.x = capX;
    state.capturePoint.z = capZ;

    let overhangX = 0, overhangZ = 0;
    if (anchoredCount === 2) {
      const A = anchoredLegs[0], B = anchoredLegs[1];
      const ex = B.x - A.x, ez = B.z - A.z;
      const e2 = Math.max(1, ex * ex + ez * ez);
      const segU = clamp(((capX - A.x) * ex + (capZ - A.z) * ez) / e2, 0.34, 0.66);
      const qx = A.x + ex * segU, qz = A.z + ez * segU;
      comX = comX * 0.72 + qx * 0.28;
      comZ = comZ * 0.72 + qz * 0.28;
      comY = A.y * (1 - segU) + B.y * segU;
      overhangX = capX - qx;
      overhangZ = capZ - qz;
    }

    // Smooth inverted-pendulum forward weight carry so pelvis glides steadily without braking between every step
    const speed = Math.hypot(effVx, effVz);
    let stepCarry = 0.56;
    if (state.activeStepLeg >= 0) {
      const aL = legs[state.activeStepLeg];
      if (aL.cycle === 'UNLOAD') stepCarry = 0.48;
      else if (aL.cycle === 'LIFT' || aL.cycle === 'SWING' || aL.cycle === 'APPROACH') stepCarry = 0.64 + 0.28 * smooth(aL.airFrac ?? 0);
      else stepCarry = 0.86;
    }
    const balG = opts?.balanceGain ?? 1.0;
    const leadLim = stanceR * (paceK > 1.4 ? 0.34 : 0.26) * stepCarry * (0.45 + 0.55 * balG);
    const rawLeadX = speed > 0.5 ? clamp((effVx / speed) * leadLim, -leadLim, leadLim) : 0;
    const rawLeadZ = speed > 0.5 ? clamp((effVz / speed) * leadLim, -leadLim, leadLim) : 0;
    const leadAlpha = Math.min(1, dt * (3.4 / timeScale));
    state.smoothLeadX += (rawLeadX - state.smoothLeadX) * leadAlpha;
    state.smoothLeadZ += (rawLeadZ - state.smoothLeadZ) * leadAlpha;
    const goalPx = comX + state.smoothLeadX;
    const goalPz = comZ + state.smoothLeadZ;
    // Lower stance slightly during fast SURGE stride for aggressive predatory silhouette
    const surgeCrouch = paceK > 1.3 ? -H * 0.032 * Math.min(1, (paceK - 1.3) / 0.8) : 0;
    let goalPy = comY + pelvisRestH + crouchOffset + surgeCrouch + stepDip + Math.sin(state.age * (2.4 / timeScale)) * (H * 0.006);

    // HARD REACH CEILING: clamp pelvis height so NO anchored leg ever hyperextends or floats ("kayang" impossible!)
    const maxReach = legLen * 0.90;
    for (let i = 0; i < 3; i++) {
      const L = legs[i];
      if (!L.anchored) continue;
      const dh = Math.hypot(L.x - state.pelvis.x, L.z - state.pelvis.z) - hipR;
      const safeDh = Math.min(Math.max(0, dh), maxReach * 0.88);
      const maxVert = Math.sqrt(Math.max(4, maxReach * maxReach - safeDh * safeDh));
      goalPy = Math.min(goalPy, L.y + ankleOffY + maxVert + 1.05 * scaleK);
    }

    // Heavy critically-damped mass-scaled body inertia (smooth Titanic weight transfer, zero 60G step-input snapping!)
    const kXY = (6.8 * Math.min(1.4, paceK) * Math.max(0.18, balG)) / (timeScale * timeScale);
    const cXY = 2 * 0.96 * Math.sqrt(kXY);
    const kY = (26 * (0.58 + 0.42 * balG)) / (timeScale * timeScale), cY = 2 * 0.98 * Math.sqrt(kY);
    const maxAccXY = (28 * Math.min(1.5, paceK)) / timeScale;
    let axP = (goalPx - state.pelvis.x) * kXY - state.pelvisVel.x * cXY;
    let azP = (goalPz - state.pelvis.z) * kXY - state.pelvisVel.z * cXY;
    const aLen = Math.hypot(axP, azP);
    if (aLen > maxAccXY) { axP *= maxAccXY / aLen; azP *= maxAccXY / aLen; }
    state.pelvisVel.x += axP * dt;
    state.pelvisVel.y += ((goalPy - state.pelvis.y) * kY - state.pelvisVel.y * cY) * dt;
    state.pelvisVel.z += azP * dt;
    state.pelvis.x += state.pelvisVel.x * dt;
    state.pelvis.y += state.pelvisVel.y * dt;
    state.pelvis.z += state.pelvisVel.z * dt;
    const cPel = clampPos(state.pelvis.x, state.pelvis.z, Math.max(24, stanceR + 16));
    if (cPel.x !== state.pelvis.x) { state.pelvis.x = cPel.x; state.pelvisVel.x *= 0.2; }
    if (cPel.z !== state.pelvis.z) { state.pelvis.z = cPel.z; state.pelvisVel.z *= 0.2; }
    // Absolute post-integration reach clamp (even under massive recoil!)
    for (let i = 0; i < 3; i++) {
      const L = legs[i];
      if (!L.anchored) continue;
      const dh = Math.hypot(L.x - state.pelvis.x, L.z - state.pelvis.z) - hipR;
      const safeDh = Math.min(Math.max(0, dh), maxReach * 0.90);
      const maxPy = L.y + ankleOffY + Math.sqrt(Math.max(4, maxReach * maxReach - safeDh * safeDh)) + 1.05 * scaleK;
      if (state.pelvis.y > maxPy) {
        state.pelvis.y = maxPy;
        if (state.pelvisVel.y > 0) state.pelvisVel.y *= 0.25;
      }
    }
    state.speed = Math.hypot(state.pelvisVel.x, state.pelvisVel.z);
    state.gaitPhase = (state.gaitPhase + dt * (state.speed / Math.max(8, stanceR * 1.4))) % 1;

    // Heavy body banking coupled to velocity, 2-leg Capture-Point overhang, braking, and bounded turn torque
    const fwdX = Math.sin(state.yaw), fwdZ = Math.cos(state.yaw);
    const rgtX = Math.cos(state.yaw), rgtZ = -Math.sin(state.yaw);
    const fwdSpd = state.pelvisVel.x * fwdX + state.pelvisVel.z * fwdZ;
    const latSpd = state.pelvisVel.x * rgtX + state.pelvisVel.z * rgtZ;
    const ohFwd = (overhangX * fwdX + overhangZ * fwdZ) / Math.max(20, stanceR);
    const ohLat = (overhangX * rgtX + overhangZ * rgtZ) / Math.max(20, stanceR);
    const wantPitch = clamp(fwdSpd * (0.0032 / timeScale) + ohFwd * 0.032 - crouchOffset * (0.004 / scaleK), -0.09, 0.08);
    const wantRoll = clamp(-latSpd * (0.0036 / timeScale) - ohLat * 0.036 - state.yawVel * 0.14, -0.08, 0.08);
    const rotScale = opts?.rotScale ?? 1.0;
    const kRot = (26 * rotScale) / (timeScale * timeScale), cRot = (10.4 * Math.sqrt(Math.max(0.15, rotScale))) / timeScale;
    state.pitchVel += ((wantPitch - state.pitch) * kRot - state.pitchVel * cRot) * dt;
    state.rollVel += ((wantRoll - state.roll) * kRot - state.rollVel * cRot) * dt;
    const pLo = -(opts?.rotClamp ?? 0.14);
    const pHi = opts?.rotClamp ?? 0.12;
    const rLim = opts?.rotClamp ?? 0.12;
    state.pitch = clamp(state.pitch + state.pitchVel * dt, pLo, pHi);
    state.roll = clamp(state.roll + state.rollVel * dt, -rLim, rLim);
  }

  function shouldSuccumb() {
    if (state.dead || state.phase === 'DYING' || state.phase === 'DEAD') return false;
    if (state.age < state.lifeLimit) return false;
    if (state.attacksDone < 1 && state.age < state.lifeLimit + 18) return false;
    return !state.activeRiftId;
  }

  const _up = { x: 0, y: 1, z: 0 };
  const _R = new Float64Array(9);
  const _w1 = { x: 0, y: 0, z: 0 }, _w2 = { x: 0, y: 0, z: 0 }, _w3 = { x: 0, y: 0, z: 0 };
  const _wp1 = { x: 0, y: 0, z: 0 }, _wp2 = { x: 0, y: 0, z: 0 }, _wp3 = { x: 0, y: 0, z: 0 };
  const _comW = { x: 0, y: 0, z: 0 };

  function supportEdgeDistance(dx, dz) {
    const px = state.pelvis.x, pz = state.pelvis.z;
    let minT = Infinity;
    for (let e = 0; e < 3; e++) {
      const a = legs[e], b = legs[(e + 1) % 3], c = legs[(e + 2) % 3];
      const ex = b.x - a.x, ez = b.z - a.z;
      let nx = -ez, nz = ex;
      const nl = Math.hypot(nx, nz);
      if (nl < 1e-4) continue;
      nx /= nl; nz /= nl;
      // Orient normal strictly outward from the opposite foot c.
      if ((c.x - a.x) * nx + (c.z - a.z) * nz > 0) { nx = -nx; nz = -nz; }
      const denom = nx * dx + nz * dz;
      if (denom > 1e-4) {
        const t = ((a.x - px) * nx + (a.z - pz) * nz) / denom;
        if (t < minT) minT = t;
      }
    }
    return Number.isFinite(minT) ? Math.max(0, minT) : stanceR;
  }

  function selectDeathArchetype() {
    const px = state.pelvis.x, pz = state.pelvis.z;
    const g0 = groundAt(px, pz);
    const rgtX = Math.cos(state.yaw), rgtZ = -Math.sin(state.yaw);
    const fwdX = Math.sin(state.yaw), fwdZ = Math.cos(state.yaw);
    yxzUp(state.pitch || 0, state.yaw || 0, state.roll || 0, _up);
    const cands = [
      { variant: 'LATERAL_TOPPLING', side: 1, pitchSign: 0, dx: rgtX, dz: rgtZ },
      { variant: 'LATERAL_TOPPLING', side: -1, pitchSign: 0, dx: -rgtX, dz: -rgtZ },
      { variant: 'FORWARD_TOPPLING', side: 0, pitchSign: 1, dx: fwdX, dz: fwdZ },
      { variant: 'BACKWARD_TOPPLING', side: 0, pitchSign: -1, dx: -fwdX, dz: -fwdZ },
    ];
    const usedByPeer = new Set();
    const peers = getPeers();
    for (let i = 0; i < peers.length; i++) {
      const pr = peers[i];
      if (!pr || pr === state || pr.id === state.id) continue;
      if ((pr.phase === 'DYING' || pr.phase === 'DEAD') && pr.deathVariant) usedByPeer.add(pr.deathVariant);
    }
    let minDrop = Infinity, maxDrop = -Infinity;
    for (let i = 0; i < cands.length; i++) {
      const c = cands[i];
      c.feasible = isInside(px + c.dx * H * 0.96, pz + c.dz * H * 0.96)
        && isInside(px + c.dx * H * 0.52, pz + c.dz * H * 0.52);
      const gMid = groundAt(px + c.dx * H * 0.38, pz + c.dz * H * 0.38);
      const gFar = groundAt(px + c.dx * H * 0.72, pz + c.dz * H * 0.72);
      c.slopeDrop = (g0 - gMid) * 0.40 + (g0 - gFar) * 0.60;
      if (c.feasible) {
        if (c.slopeDrop < minDrop) minDrop = c.slopeDrop;
        if (c.slopeDrop > maxDrop) maxDrop = c.slopeDrop;
      }
    }
    const slopeSpread = Number.isFinite(maxDrop - minDrop) ? (maxDrop - minDrop) : 0;
    const steepSlope = slopeSpread >= H * 0.045;
    const hasExplicitFeasible = Boolean(explicitDeathVariant)
      && cands.some(c => c.variant === explicitDeathVariant && c.feasible);
    const hasAnyFeasible = cands.some(c => c.feasible);
    const pool = hasExplicitFeasible
      ? cands.filter(c => c.variant === explicitDeathVariant && c.feasible)
      : hasAnyFeasible
        ? cands.filter(c => c.feasible)
        : cands;
    let maxScore = -Infinity;
    for (let i = 0; i < pool.length; i++) {
      const c = pool[i];
      const slopeScore = clamp(c.slopeDrop / Math.max(8, H * 0.055), -3.0, 5.0) * 2.2;
      const momScore = clamp((state.pelvisVel.x * c.dx + state.pelvisVel.z * c.dz) / Math.max(4, walkSpeed), -1.0, 2.0) * 1.05;
      const leanScore = clamp((_up.x * c.dx + _up.z * c.dz) * 3.4, -1.0, 2.0);
      const dEdge = supportEdgeDistance(c.dx, c.dz);
      const supportScore = clamp((stanceR - dEdge) / Math.max(10, stanceR), 0, 1.4) * 0.75;
      let urbanPen = 0;
      const near = queryBuildings(px + c.dx * H * 0.55, pz + c.dz * H * 0.55, H * 0.30);
      for (let bi = 0; bi < near.length; bi++) {
        if ((near[bi].y1 - near[bi].y0) > crushH) { urbanPen = -1.35; break; }
      }
      const prefBonus = (!explicitDeathVariant && preferredDeathVariant && c.variant === preferredDeathVariant)
        ? (steepSlope ? 0.55 : 2.8)
        : 0;
      const peerPen = (!explicitDeathVariant && usedByPeer.has(c.variant)) ? -0.95 : 0;
      // Normalize 2-sided lateral pair against 1-sided forward/backward on flat neutral ground.
      const prior = (!hasExplicitFeasible && c.variant === 'LATERAL_TOPPLING') ? -0.45 : 0;
      c.score = slopeScore + momScore + leanScore + supportScore + urbanPen + prefBonus + peerPen + prior;
      if (c.score > maxScore) maxScore = c.score;
    }
    const temp = steepSlope ? 0.42 : 0.65;
    let wSum = 0;
    for (let i = 0; i < pool.length; i++) {
      pool[i].w = Math.exp(clamp((pool[i].score - maxScore) / temp, -14, 0));
      wSum += pool[i].w;
    }
    let pick = random() * (wSum || 1);
    let chosen = pool[0];
    for (let i = 0; i < pool.length; i++) {
      pick -= pool[i].w;
      if (pick <= 0) { chosen = pool[i]; break; }
    }
    state.deathVariant = chosen.variant;
    state.deathSide = chosen.side || (random() < 0.5 ? -1 : 1);
    state.deathPitchSign = chosen.pitchSign;
    state.deathStartYaw = state.yaw;
    state.deathFallDir.x = chosen.dx;
    state.deathFallDir.z = chosen.dz;
  }

  function ensureFallDirInside() {
    const px = state.pelvis.x, pz = state.pelvis.z;
    const rgtX = Math.cos(state.yaw), rgtZ = -Math.sin(state.yaw);
    const fwdX = Math.sin(state.yaw), fwdZ = Math.cos(state.yaw);
    const ok = (dx, dz) => isInside(px + dx * H * 0.90, pz + dz * H * 0.90);
    if (state.deathVariant === 'LATERAL_TOPPLING') {
      let s = state.deathSide || 1;
      if (!ok(rgtX * s, rgtZ * s) && ok(-rgtX * s, -rgtZ * s)) s = -s;
      state.deathSide = s;
      state.deathFallDir.x = rgtX * s;
      state.deathFallDir.z = rgtZ * s;
    } else {
      let p = state.deathPitchSign || (state.deathVariant === 'BACKWARD_TOPPLING' ? -1 : 1);
      if (!ok(fwdX * p, fwdZ * p) && ok(-fwdX * p, -fwdZ * p)) {
        p = -p;
        state.deathVariant = p > 0 ? 'FORWARD_TOPPLING' : 'BACKWARD_TOPPLING';
        if (state.deathFault) {
          state.deathFault.variant = state.deathVariant;
          state.deathFault.pitchSign = p;
        }
      }
      state.deathPitchSign = p;
      state.deathFallDir.x = fwdX * p;
      state.deathFallDir.z = fwdZ * p;
    }
  }

  function fireDeathPart(part, x, z, massFrac) {
    if (!state.deathPartsFired) state.deathPartsFired = {};
    if (state.deathPartsFired[part]) return;
    state.deathPartsFired[part] = true;
    const cp = clampPos(x, z, 12);
    const gy = groundAt(cp.x, cp.z);
    onDeathPartImpact?.(state, { part, x: cp.x, y: gy, z: cp.z, scaleK, H, massFrac });
  }

  function fireDeathCue(cue, x, y, z, intensity = 1) {
    const fault = state.deathFault;
    if (!fault) return;
    if (fault.cuesFired[cue]) return;
    fault.cuesFired[cue] = true;
    onDeathAudioCue?.(state, cue, x, y, z, intensity);
  }

  function enterDeathStage(next) {
    if (state.deathStage === next) return;
    state.deathStage = next;
    state.deathStageTime = 0;
    if (state.deathStagesSeen && !state.deathStagesSeen.includes(next)) state.deathStagesSeen.push(next);
  }

  function beginDeath() {
    if (state.activeRiftId != null) {
      onRiftCollapse?.(state, state.activeRiftId);
      state.activeRiftId = null;
    }
    state.projectile.active = false;
    state.projectile.wakeEnv = 0;
    state.projectile.morphPhase = 'IDLE';
    state.chargeK = 0;
    state.coreCompressK = 0;
    state.podConverge = 0;
    selectDeathArchetype();
    const variant = state.deathVariant;
    const rt = Math.sqrt(timeScale);
    const isLat = variant === 'LATERAL_TOPPLING';
    const isBack = variant === 'BACKWARD_TOPPLING';

    const motorFailOrder = [0, 1, 2];
    for (let i = 2; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      const tmp = motorFailOrder[i]; motorFailOrder[i] = motorFailOrder[j]; motorFailOrder[j] = tmp;
    }
    const dysfunctionDur = (1.68 + random() * 0.52) * rt;
    const recoveryDur = (2.34 + random() * 0.56) * rt;
    const instabilityDur = (0.72 + random() * 0.24) * rt;
    const recoveryAttempts = 2 + Math.floor(random() * 3); // 2..4 failed corrective steps
    const correctiveTimes = [];
    for (let r = 0; r < recoveryAttempts; r++) {
      const frac = (r + 0.16 + random() * 0.44) / recoveryAttempts;
      correctiveTimes.push(frac * recoveryDur * 0.86);
    }
    correctiveTimes.sort((a, b) => a - b);

    const swaySign = random() < 0.5 ? -1 : 1;
    const swayAmp = 0.84 + random() * 0.36;
    const preDur = dysfunctionDur + recoveryDur;
    const pulseCount = 8 + Math.floor(random() * 4);
    const pulses = [];
    for (let k = 0; k < pulseCount; k++) {
      const frac = (k + 0.12 + random() * 0.64) / pulseCount;
      const dir = ((k & 1) === 0 ? swaySign : -swaySign);
      pulses.push({
        at: frac * preDur * 0.94,
        dur: (0.18 + random() * 0.18) * rt,
        leg: motorFailOrder[k % 3],
        dir,
        rollMag: (isLat ? 3.8 : 2.6) + random() * 2.4,
        pitchMag: (isLat ? 2.1 : 3.6) + random() * 2.2,
        headYawMag: (random() - 0.5) * 9.5,
        headPitchMag: (random() - 0.62) * 5.2,
      });
    }
    pulses.sort((a, b) => a.at - b.at);

    const audioTimingJitter = 0.78 + random() * 0.44;
    state.deathFault = {
      variant,
      pitchSign: isLat ? 0 : (isBack ? -1 : 1),
      motorFailOrder,
      failOrder: [...motorFailOrder],
      dysfunctionDur,
      recoveryDur,
      instabilityDur,
      recoveryAttempts,
      recoveryIdx: 0,
      correctiveTimes,
      swaySign,
      swayAmp,
      pulses,
      initAngMom: {
        roll: (random() - 0.5) * 0.08,
        pitch: (random() - 0.5) * 0.08,
        yaw: (random() - 0.5) * 0.12,
      },
      impactRollOffset: isLat ? 0 : (random() - 0.5) * 0.18,
      impactPitchOffset: isLat ? (random() - 0.45) * 0.22 : 0,
      impactYawTwist: (random() - 0.5) * 0.16,
      audioTimingJitter,
      recoveryGroanAt: recoveryDur * clamp(0.28 * audioTimingJitter, 0.15, 0.55),
      lockCreakAt: instabilityDur * clamp(0.35 * audioTimingJitter, 0.12, 0.65),
      cuesFired: {},
      legSweepAt: [-99, -99, -99],
      legLateralBias: [(random() - 0.5) * 1.2 || 0.25, (random() - 0.5) * 1.2 || -0.35, (random() - 0.5) * 1.2 || 0.3],
      chains: null,
      pivot: null,
      pVel: { x: 0, y: 0, z: 0 },
      fdFixed: { x: state.deathFallDir.x, z: state.deathFallDir.z },
      armR: pelvisRestH,
      armLat: 0,
      armTheta: 0,
      armThetaSnap: 0,
      armOmega: 0,
      primaryLead: 0,
      comLocal: { x: 0, y: 0, z: 0 },
      freeDrop: false,
      baseYaw: state.yaw,
      targetRoll: isLat ? (-state.deathSide * (1.44 + random() * 0.04)) : 0,
      targetPitch: isLat ? 0 : ((isBack ? -1 : 1) * (1.44 + random() * 0.04)),
      maxRollLim: isLat ? 1.48 : 0.34,
      maxPitchLim: isLat ? 0.38 : 1.48,
      preTime: 0,
    };
    state.deathFault.targetRoll += isLat ? 0 : state.deathFault.impactRollOffset;
    state.deathFault.targetPitch += isLat ? state.deathFault.impactPitchOffset : 0;

    state.deathControl.motorTorqueK = 1;
    state.deathControl.balanceGainK = 1;
    state.deathControl.jointStiffnessK = 1;
    state.deathControl.jointLocked = false;
    state.deathStage = 'MOTOR_DYSFUNCTION';
    state.deathStageTime = 0;
    state.deathStagesSeen = ['MOTOR_DYSFUNCTION'];
    state.deathCollapseT = 0;
    state.deathSettleT = 0;
    state.metrics.maxDeathKneeErr = 0;
    state.metrics.maxDeathHockErr = 0;
    yxzUp(state.pitch || 0, state.yaw || 0, state.roll || 0, _up);
    state.deathAngle = Math.acos(clamp(_up.y, -1, 1));
    state.deathAngVel = Math.hypot(state.rollVel || 0, state.pitchVel || 0);
    state.deathImpactFired = false;
    state.deathPartsFired = {};
    state.deathPodDue = Infinity;
    state.fallenBlend = 0;
    setPhase('DYING', 26.0 * timeScale);
    onDeathStart?.(state);
  }

  function snapshotDeathChains(dt) {
    const fault = state.deathFault;
    const rt = Math.sqrt(timeScale);
    ensureFallDirInside();
    const fdx = state.deathFallDir.x, fdz = state.deathFallDir.z;
    const perpX = -fdz, perpZ = fdx;
    fault.fdFixed.x = fdx;
    fault.fdFixed.z = fdz;
    fault.baseYaw = state.yaw;
    const isLat = fault.variant === 'LATERAL_TOPPLING';
    const isFwd = fault.variant === 'FORWARD_TOPPLING';
    const primarySign = isLat ? -state.deathSide : fault.pitchSign;
    if (isLat) fault.targetRoll = primarySign * Math.abs(fault.targetRoll || 1.46);
    else fault.targetPitch = primarySign * Math.abs(fault.targetPitch || 1.46);

    const order = [0, 1, 2].map(i => ({
      i,
      dot: (legs[i].x - state.pelvis.x) * fdx + (legs[i].z - state.pelvis.z) * fdz,
      anchored: legs[i].anchored ? 1 : 0,
    })).sort((a, b) => (b.dot + b.anchored * stanceR * 0.22) - (a.dot + a.anchored * stanceR * 0.22));
    fault.failOrder = order.map(it => it.i);
    const rankOf = [0, 0, 0];
    order.forEach((it, r) => { rankOf[it.i] = r; });

    // Pivot on the actual downhill support edge (twin front axle for FORWARD, rear foot for BACKWARD, side edge for LATERAL).
    const o0 = legs[order[0].i], o1 = legs[order[1].i];
    const w0 = isFwd ? 0.50 : isLat ? 0.68 : 0.84;
    const pivX = o0.x * w0 + o1.x * (1 - w0);
    const pivZ = o0.z * w0 + o1.z * (1 - w0);
    const pivY = groundAt(pivX, pivZ);
    fault.pivot = { x: pivX, y: pivY, z: pivZ };

    const rx = state.pelvis.x - pivX;
    const ry = Math.max(12, state.pelvis.y - pivY);
    const rz = state.pelvis.z - pivZ;
    const dAlong = rx * fdx + rz * fdz;
    const dLat = rx * perpX + rz * perpZ;
    const armR = Math.hypot(dAlong, ry);
    const armTheta = Math.atan2(dAlong, ry);
    fault.armR = armR;
    fault.armLat = dLat;
    fault.armTheta = armTheta;
    fault.armThetaSnap = armTheta;

    const tx = fdx * Math.cos(armTheta), ty = -Math.sin(armTheta), tz = fdz * Math.cos(armTheta);
    const vTang = state.pelvisVel.x * tx + state.pelvisVel.y * ty + state.pelvisVel.z * tz;
    fault.armOmega = clamp(vTang / Math.max(10, armR), -0.30 / rt, 0.45 / rt);
    const maxPv = 20 * rt;
    fault.pVel.x = clamp(state.pelvisVel.x - fault.armOmega * armR * tx, -maxPv, maxPv);
    fault.pVel.y = 0;
    fault.pVel.z = clamp(state.pelvisVel.z - fault.armOmega * armR * tz, -maxPv, maxPv);
    fault.freeDrop = false;

    const primaryNow = isLat ? state.roll : state.pitch;
    fault.primaryLead = primaryNow * primarySign - armTheta;

    // Capture each articulated 3-link leg strictly in pelvis-local orthogonal coordinates (0.000 m boundary seam,
    // locked L1/L2/L3 lengths, locked knee/hock internal bend angles, preserved S-bow Bezier curvature).
    yxzBasis(state.pitch, state.yaw, state.roll, _R);
    let legComX = 0, legComY = 0, legComZ = 0;
    const toLoc = (pt, orig) => {
      const o = { x: 0, y: 0, z: 0 };
      return mulRT(_R, pt.x - orig.x, pt.y - orig.y, pt.z - orig.z, o);
    };
    fault.chains = legs.map((L, i) => {
      const { j0, j1, j2, j3 } = L.joints;
      const bz = L.bezier;
      const locJ1 = toLoc(j1, j0);
      const locJ2 = toLoc(j2, j0);
      const locJ3 = toLoc(j3, j0);
      const locP1 = toLoc(bz.p1, j0);
      const locP2 = toLoc(bz.p2, j0);
      const locP3 = toLoc(bz.p3, j0);
      const locHip = toLoc(j0, state.pelvis);
      legComX += locHip.x + locJ1.x * 0.42 + locJ2.x * 0.38 + locJ3.x * 0.20;
      legComY += locHip.y + locJ1.y * 0.42 + locJ2.y * 0.38 + locJ3.y * 0.20;
      legComZ += locHip.z + locJ1.z * 0.42 + locJ2.z * 0.38 + locJ3.z * 0.20;
      const pLen = Math.hypot(L.planeDir.x, L.planeDir.z) || 1;
      const hLen = Math.hypot(j3.x - j0.x, j3.z - j0.z);
      return {
        rank: rankOf[i],
        anchored: L.anchored,
        unanchorBlend: L.anchored ? 0 : 1,
        locJ1, locJ2, locJ3, locP1, locP2, locP3,
        lockQ: { az: L.q.az, el: L.q.el, knee: L.q.knee, hock: L.q.hock },
        lockKneeRad: jointBendAngle(j0, j1, j2),
        lockHockRad: jointBendAngle(j1, j2, j3),
        hipAz: 0,
        hipEl: 0,
        hipTwist: 0,
        hipElVel: 0,
        hipTwistVel: 0,
        twistSign: 0,
        kneeDirX: hLen > 1 ? (j3.x - j0.x) / hLen : (L.planeDir.x / pLen),
        kneeDirZ: hLen > 1 ? (j3.z - j0.z) / hLen : (L.planeDir.z / pLen),
        prevJ1Y: j1.y,
        prevJ3Y: j3.y,
        footHitFired: false,
      };
    });
    // Top-heavy mass distribution: 72% command sphere/pelvis + 28% three articulated obsidian legs.
    fault.comLocal.x = (legComX / 3) * 0.28;
    fault.comLocal.y = (3.4 * scaleK) * 0.72 + (legComY / 3) * 0.28;
    fault.comLocal.z = (0.15 * scaleK) * 0.72 + (legComZ / 3) * 0.28;
  }

  function stepPreToppleDeath(dt, fault, isRecovery) {
    const rt = Math.sqrt(timeScale);
    const dur = isRecovery ? fault.recoveryDur : fault.dysfunctionDur;
    const u = clamp(state.deathStageTime / Math.max(0.1, dur), 0, 1);
    const su = smooth(u);
    fault.preTime += dt;

    const motorK = isRecovery ? (0.72 - 0.40 * su) : (1.0 - 0.28 * su);
    const balK = isRecovery ? (0.78 - 0.56 * su) : (1.0 - 0.22 * su);
    state.deathControl.motorTorqueK = motorK;
    state.deathControl.balanceGainK = balK;
    state.deathControl.jointStiffnessK = isRecovery ? (1.0 + 0.15 * u) : 1.0;
    state.deathControl.jointLocked = false;
    state.fallenBlend = isRecovery ? (0.18 + 0.28 * su) : (0.18 * su);

    if (isRecovery && state.deathStageTime >= fault.recoveryGroanAt) {
      fireDeathCue('strain', state.pelvis.x, state.pelvis.y, state.pelvis.z, 0.85);
    }

    // Desynchronized per-leg actuator-dropout pulses ordered by motorFailOrder (no knee-crouch!).
    let rollAcc = 0, pitchAcc = 0, headYawAcc = 0, headPitchAcc = 0, pulsePeak = 0;
    for (let k = 0; k < fault.pulses.length; k++) {
      const p = fault.pulses[k];
      if (fault.preTime < p.at || fault.preTime > p.at + p.dur) continue;
      const pu = (fault.preTime - p.at) / Math.max(0.04, p.dur);
      const env = Math.sin(pu * Math.PI) * Math.exp(-pu * 0.72);
      const jerk = pu < 0.52 ? 1.0 : -0.62;
      pulsePeak = Math.max(pulsePeak, env);
      const gain = (isRecovery ? 1.18 : 0.78) * fault.swayAmp / rt;
      rollAcc += p.dir * p.rollMag * env * jerk * gain;
      pitchAcc += p.dir * p.pitchMag * env * jerk * gain;
      headYawAcc += p.headYawMag * env * jerk;
      headPitchAcc += p.headPitchMag * env;
      const pLeg = legs[p.leg];
      pLeg.conduitPulse = Math.max(pLeg.conduitPulse, 0.92 * env);
      pLeg.spasmFlex = clamp(p.dir * 0.011 * env * jerk, -0.014, 0.014);
    }

    // Intermittent weapon-core brownout flicker + high-frequency head tremor.
    const slotHz = isRecovery ? 15.0 : 10.5;
    const stepSlot = Math.floor(state.age * slotHz + (state.seed & 7));
    const hashFlick = Math.abs(Math.sin(stepSlot * 12.9898 + 78.233)) % 1;
    const dimBase = isRecovery ? (0.58 - 0.24 * u) : (0.94 - 0.36 * u);
    const flicker = hashFlick < (isRecovery ? 0.34 : 0.22) ? 0.14 : hashFlick > 0.86 ? 1.0 : 0.62;
    state.coreGlow = clamp(pulsePeak > 0.30 ? (dimBase * flicker * 0.35 + pulsePeak * 0.72) : (dimBase * flicker), 0.04, 1.0);

    const isLat = fault.variant === 'LATERAL_TOPPLING';
    const isBack = fault.variant === 'BACKWARD_TOPPLING';
    const rSign = -state.deathSide;
    const pSign = fault.pitchSign || 1;
    const tS = fault.preTime / rt;
    const seedPh = (state.seed & 255) * 0.037;
    const envSway = (isRecovery ? (0.55 + 0.45 * su) : (0.25 + 0.35 * su)) * fault.swayAmp;
    const oscA = Math.sin(tS * 2.55 + seedPh) * fault.swaySign;
    const oscB = Math.sin(tS * 4.35 - seedPh * 1.3) * fault.swaySign;
    const wave = (oscA * 0.70 + oscB * 0.30) * envSway;
    const crossWave = Math.cos(tS * 3.10 + seedPh * 1.6) * envSway;

    // Late, under-powered corrective step attempts during FAILED_RECOVERY (never folding knees!).
    let preferStepLeg = -1, stepShortMul = 1.0, stepErrLat = 0;
    if (isRecovery && fault.recoveryIdx < fault.correctiveTimes.length && state.deathStageTime >= fault.correctiveTimes[fault.recoveryIdx]) {
      const fdx = state.deathFallDir.x, fdz = state.deathFallDir.z;
      let best = fault.motorFailOrder[fault.recoveryIdx % 3], bestD = -Infinity;
      for (let i = 0; i < 3; i++) {
        if (!legs[i].anchored || i === state.lastStepLeg) continue;
        const d = (legs[i].x - state.pelvis.x) * fdx + (legs[i].z - state.pelvis.z) * fdz;
        if (d > bestD) { bestD = d; best = i; }
      }
      if (state.activeStepLeg < 0 && legs[best]?.anchored) {
        preferStepLeg = best;
        // Too-short, slightly mistimed lateral catch footstep -> fails to reclaim CoM.
        stepShortMul = 0.74 + 0.10 * (fault.recoveryIdx & 1);
        stepErrLat = fault.swaySign * ((fault.recoveryIdx & 1) ? 1 : -1) * stanceR * 0.22;
        fault.recoveryIdx++;
      } else if (state.deathStageTime > fault.correctiveTimes[fault.recoveryIdx] + 0.35 * rt) {
        fault.recoveryIdx++;
      }
    }

    const rgtX = Math.cos(state.yaw), rgtZ = -Math.sin(state.yaw);
    const fwdX = Math.sin(state.yaw), fwdZ = Math.cos(state.yaw);
    const fdX = isLat ? rgtX * state.deathSide : fwdX * pSign;
    const fdZ = isLat ? rgtZ * state.deathSide : fwdZ * pSign;
    const commitU = isRecovery ? smooth(clamp((u - 0.45) / 0.55, 0, 1)) : 0;
    // Gently shift CoM toward the falling edge during late FAILED_RECOVERY while keeping legs tall and rigid.
    const driftAlong = walkSpeed * (isRecovery ? (0.42 * oscA + (isBack ? 0.68 : 0.58) * commitU) : (0.34 * oscA));
    const driftCross = walkSpeed * (isRecovery ? 0.28 : 0.22) * crossWave;
    const wantVx = fdX * driftAlong + (-fdZ) * driftCross;
    const wantVz = fdZ * driftAlong + fdX * driftCross;
    // Tiny stiff vertical shudder only (no kneeling or leg-folding squat!).
    const rigidSlump = -H * ((isRecovery ? 0.018 : 0.008) * u + 0.012 * pulsePeak);
    stepLocomotion(dt, wantVx, wantVz, wrapAngle(state.yaw + crossWave * 0.12), 1.0, rigidSlump, {
      pivotTrigger: 0.48,
      rotClamp: 0.54,
      rotScale: isRecovery ? 0.04 : 0.10,
      balanceGain: balK,
      cadenceMul: isRecovery ? (1.28 + 0.62 * u) : (1.0 + 0.22 * u),
      preferStepLeg,
      stepShortMul,
      stepErrLat,
    });

    // Erratic unstable load transfer telemetry on anchored legs during FAILED_RECOVERY.
    if (isRecovery) {
      for (let i = 0; i < 3; i++) {
        if (!legs[i].anchored) continue;
        const proj = ((legs[i].x - state.pelvis.x) * fdX + (legs[i].z - state.pelvis.z) * fdZ) / Math.max(12, stanceR);
        legs[i].load = clamp(0.33 + 0.28 * (oscA + commitU) * proj, 0.05, 0.92);
      }
    }

    const wantRoll = isLat
      ? rSign * (0.46 * wave + (isRecovery ? (-0.10 * (1 - commitU) + 0.40 * commitU) : -0.10 * su))
      : 0.28 * wave + 0.10 * crossWave + fault.impactRollOffset * 0.35 * commitU;
    const wantPitch = isLat
      ? 0.20 * crossWave + fault.impactPitchOffset * 0.35 * commitU
      : pSign * (0.40 * wave + (isRecovery ? (-0.08 * (1 - commitU) + 0.38 * commitU) : -0.06 * su));
    const rLimV = 1.55 / rt;
    const pLimV = 1.45 / rt;
    const kTilt = 3.8 + 1.2 * balK;
    const cTilt = 1.45 + 0.55 * balK;
    state.rollVel = clamp(state.rollVel + (rollAcc + (wantRoll - state.roll) * kTilt - state.rollVel * cTilt) * dt, -rLimV, rLimV);
    state.pitchVel = clamp(state.pitchVel + (pitchAcc + (wantPitch - state.pitch) * kTilt - state.pitchVel * cTilt) * dt, -pLimV, pLimV);
    state.roll = clamp(state.roll + state.rollVel * dt, -0.54, 0.54);
    state.pitch = clamp(state.pitch + state.pitchVel * dt, -0.52, 0.52);

    // Head turret loses stabilization with high-frequency tremor (11..16 Hz).
    const tremY = Math.sin(state.age * 13.7 + seedPh) * (isRecovery ? 0.09 : 0.13);
    const tremP = Math.cos(state.age * 16.3 - seedPh) * (isRecovery ? 0.07 : 0.11);
    const wantHeadYaw = wrapAngle(state.yaw + state.deathSide * 0.18 * (isRecovery ? 1 : u) + tremY);
    const wantHeadPitch = (isBack ? 0.14 : -0.22) - 0.18 * (isRecovery ? u : u * 0.4) + tremP;
    const hStiff = (isRecovery ? 4.2 : 6.8) * Math.max(0.35, motorK);
    state.headYawVel = clamp(state.headYawVel + (wrapAngle(wantHeadYaw - state.headYaw) * hStiff + headYawAcc - state.headYawVel * 3.6) * dt, -2.8, 2.8);
    state.headPitchVel = clamp(state.headPitchVel + ((wantHeadPitch - state.headPitch) * hStiff + headPitchAcc - state.headPitchVel * 3.8) * dt, -2.4, 2.4);
    state.headYaw = wrapAngle(state.headYaw + state.headYawVel * dt);
    state.headPitch = clamp(state.headPitch + state.headPitchVel * dt, -0.68, 0.30);

    yxzUp(state.pitch, state.yaw, state.roll, _up);
    state.deathAngle = Math.acos(clamp(_up.y, -1, 1));
    state.deathAngVel = Math.hypot(state.rollVel, state.pitchVel);
    // Keep crouchRatio minimal so all 3 legs maintain tall rigid articulation throughout dysfunction & recovery.
    solveConstrained3LinkIK(dt, clamp(0.06 + 0.09 * (isRecovery ? u : u * 0.5) + 0.03 * pulsePeak, 0, 0.18), false);

    if (u >= 1) {
      if (!isRecovery) {
        enterDeathStage('FAILED_RECOVERY');
      } else {
        snapshotDeathChains(dt);
        state.activeStepLeg = -1;
        enterDeathStage('CRITICAL_INSTABILITY');
      }
    }
  }

  function stepDying(dt) {
    const fault = state.deathFault;
    if (!fault) { beginDeath(); return; }
    state.deathStageTime += dt;

    if (state.deathStage === 'MOTOR_DYSFUNCTION') {
      stepPreToppleDeath(dt, fault, false);
      return;
    }
    if (state.deathStage === 'FAILED_RECOVERY') {
      stepPreToppleDeath(dt, fault, true);
      return;
    }

    // Stages 3-5: CRITICAL_INSTABILITY -> IRREVERSIBLE_TOPPLING -> IMPACT_SETTLING
    // Single authoritative rigid-articulated inverted-pendulum collapse about the live ground-contact pivot.
    // Zero FABRIK, zero knee buckling, zero leg folding, exact L1/L2/L3 and locked internal knee/hock angles.
    const rt = Math.sqrt(timeScale);
    const chains = fault.chains;
    const isLat = fault.variant === 'LATERAL_TOPPLING';
    const primarySign = isLat ? -state.deathSide : (fault.pitchSign || 1);
    const fd = fault.fdFixed;
    const perpX = -fd.z, perpZ = fd.x;
    const gEff = 9.81 * 3.85 * Math.pow(Math.max(1, H / 200), 0.36);
    const headArm = 5.4 * scaleK;
    const maxRoll = fault.maxRollLim ?? 1.48;
    const maxPitch = fault.maxPitchLim ?? 1.48;
    const pMargin = Math.min(280, Math.max(24, stanceR + 16));
    const inInstab = state.deathStage === 'CRITICAL_INSTABILITY';
    const inTopple = state.deathStage === 'IRREVERSIBLE_TOPPLING';
    const inSettle = state.deathStage === 'IMPACT_SETTLING';

    const oldPx = state.pelvis.x, oldPy = state.pelvis.y, oldPz = state.pelvis.z;

    if (inInstab) {
      const iu = clamp(state.deathStageTime / Math.max(0.15, fault.instabilityDur), 0, 1);
      const siu = smooth(iu);
      state.deathControl.motorTorqueK = 0.32 * (1 - siu);
      state.deathControl.balanceGainK = 0.22 * (1 - siu);
      state.deathControl.jointStiffnessK = 1.15 + 0.65 * siu;
      state.deathControl.jointLocked = iu >= 0.65;
      state.fallenBlend = 0.46 + 0.38 * siu;
      if (state.deathStageTime >= fault.lockCreakAt) {
        fireDeathCue('seize', state.pelvis.x, state.pelvis.y, state.pelvis.z, 1.0);
      }
      for (let i = 0; i < 3; i++) {
        const pulse = i === fault.failOrder[0] ? Math.max(0, 1 - iu * 1.6) : 0;
        legs[i].conduitPulse = Math.max(pulse, legs[i].conduitPulse - dt * 2.4);
      }
      const flick = (Math.abs(Math.sin(Math.floor(state.age * 18) * 37.7)) % 1) < 0.38 ? 0.08 : 0.66;
      state.coreGlow = clamp((0.36 - 0.18 * iu) * flick, 0.02, 0.55);
    } else if (inTopple) {
      state.deathCollapseT += dt;
      state.deathControl.motorTorqueK = 0;
      state.deathControl.balanceGainK = 0;
      state.deathControl.jointStiffnessK = 2.0;
      state.deathControl.jointLocked = true;
      state.fallenBlend = Math.min(1.0, state.fallenBlend + dt * 1.8);
      for (let i = 0; i < 3; i++) legs[i].conduitPulse = Math.max(0, legs[i].conduitPulse - dt * 3.0);
      const fallFrac = clamp((state.deathAngle - 0.40) / 1.04, 0, 1);
      const flick = (Math.abs(Math.sin(Math.floor(state.age * 20) * 19.1)) % 1) < 0.45 ? 0.06 : 0.90;
      state.coreGlow = clamp((1 - fallFrac) * 0.28 * flick, 0, 0.38);
    } else if (inSettle) {
      state.deathSettleT += dt / (1.42 * rt);
      state.deathControl.motorTorqueK = 0;
      state.deathControl.balanceGainK = 0;
      state.deathControl.jointStiffnessK = 2.0;
      state.deathControl.jointLocked = true;
      state.fallenBlend = 1.0;
      for (let i = 0; i < 3; i++) legs[i].conduitPulse = 0;
      if (state.deathSettleT >= 0.34) {
        fireDeathCue('settle', state.pelvis.x, state.pelvis.y, state.pelvis.z, 0.72);
      }
      const dyingBlink = (state.deathSettleT > 0.16 && state.deathSettleT < 0.24) ? 0.18 : 0;
      state.coreGlow = Math.max(0, (1 - state.deathSettleT * 1.45) * 0.10 + dyingBlink);
    }

    if (inInstab || inTopple) {
      yxzBasis(state.pitch, state.yaw, state.roll, _R);
      mulR(_R, fault.comLocal.x, fault.comLocal.y, fault.comLocal.z, _comW);
      const comX = state.pelvis.x + _comW.x;
      const comY = state.pelvis.y + _comW.y;
      const comZ = state.pelvis.z + _comW.z;
      const rx = comX - fault.pivot.x, ry = comY - fault.pivot.y, rz = comZ - fault.pivot.z;
      const r2 = Math.max(H * H * 0.16, rx * rx + ry * ry + rz * rz);
      const inertiaPerM = r2 + (0.28 * H) * (0.28 * H);
      const lever = rx * fd.x + rz * fd.z;

      let armAlpha = (gEff * Math.max(lever, 0.05 * H)) / inertiaPerM;
      if (inInstab) {
        const iu = clamp(state.deathStageTime / Math.max(0.15, fault.instabilityDur), 0, 1);
        // Brief failing actuator hitch before CoM spills permanently past the pivot edge.
        const hitch = (iu > 0.32 && iu < 0.50) ? Math.sin(((iu - 0.32) / 0.18) * Math.PI) : 0;
        const resist = state.deathControl.balanceGainK * (gEff * 0.14 * H / inertiaPerM) * (1 + 0.55 * hitch);
        const lurch = (gEff * 0.28 * H / inertiaPerM) * (0.45 + 0.90 * smooth(iu));
        armAlpha = Math.max(0.04 / (rt * rt), lurch + (lever > 0 ? armAlpha * 0.65 : 0) - resist) - fault.armOmega * 1.15;
      } else {
        // Pure gravitational overturning torque once past the point of no return.
        armAlpha = Math.max(0.30 / (rt * rt), armAlpha * 2.45) - fault.armOmega * 0.08;
      }

      const maxArmOmega = (inInstab ? 0.62 : 1.24) / rt;
      fault.armOmega = clamp(fault.armOmega + armAlpha * dt, -0.25 / rt, maxArmOmega);
      fault.armTheta = clamp(fault.armTheta + fault.armOmega * dt, -0.75, 1.50);

      // Decay residual pivot skid velocity smoothly via ground friction (0.000 m/s seam at snapshot!).
      const pFric = Math.exp(-5.2 * dt);
      fault.pVel.x *= pFric;
      fault.pVel.z *= pFric;
      fault.pivot.x += fault.pVel.x * dt;
      fault.pivot.z += fault.pVel.z * dt;
      fault.armLat *= Math.exp(-1.2 * dt);
      if (fault.freeDrop) {
        fault.pVel.y -= gEff * dt;
        fault.pivot.y += fault.pVel.y * dt;
      }

      let nx = fault.pivot.x + fd.x * fault.armR * Math.sin(fault.armTheta) + perpX * fault.armLat;
      let nz = fault.pivot.z + fd.z * fault.armR * Math.sin(fault.armTheta) + perpZ * fault.armLat;
      let ny = fault.pivot.y + fault.armR * Math.cos(fault.armTheta);
      const cPel = clampPos(nx, nz, pMargin);
      if (cPel.x !== nx || cPel.z !== nz) {
        fault.pivot.x += cPel.x - nx;
        fault.pivot.z += cPel.z - nz;
        fault.pVel.x *= 0.15;
        fault.pVel.z *= 0.15;
        nx = cPel.x; nz = cPel.z;
      }
      const pFloorNow = groundAt(nx, nz) + 2.30 * scaleK;
      if (ny <= pFloorNow) {
        fault.pivot.y += pFloorNow - ny;
        ny = pFloorNow;
        if (fault.pVel.y < -2.0 || (oldPy - ny) / Math.max(1e-3, dt) > 6.0) {
          fireDeathPart('pelvis', nx, nz, 0.55);
          fault.pVel.y = -fault.pVel.y * 0.10;
        } else {
          fault.pVel.y = 0;
        }
        fault.freeDrop = false;
      } else if (inTopple && fault.armTheta >= 1.38 && ny > pFloorNow + 0.55 * scaleK) {
        // Falling onto a downhill slope: let the rigid assembly finish dropping onto the lower terrain.
        fault.freeDrop = true;
      }
      state.pelvis.x = nx;
      state.pelvis.y = ny;
      state.pelvis.z = nz;
      state.pelvisVel.x = (nx - oldPx) / Math.max(1e-3, dt);
      state.pelvisVel.y = (ny - oldPy) / Math.max(1e-3, dt);
      state.pelvisVel.z = (nz - oldPz) / Math.max(1e-3, dt);

      // Couple primary chassis tilt smoothly to the rigid pendulum arm (zero snap at snapshot, zero gimbal lock).
      const leadDen = Math.max(0.35, 1.44 - fault.armThetaSnap);
      const leadK = 1 - smooth(clamp((fault.armTheta - fault.armThetaSnap) / leadDen, 0, 1));
      const wantPrimary = primarySign * clamp(fault.armTheta + fault.primaryLead * leadK, -1.48, 1.48);
      const ffVel = primarySign * fault.armOmega * (1 - clamp(fault.primaryLead * 0.25, -0.25, 0.45) * leadK);
      const maxPriV = (inInstab ? 0.85 : 1.45) / rt;
      const maxSecV = 0.65 / rt;
      const maxYawV = 0.22 / rt;
      const wantYaw = wrapAngle(fault.baseYaw + fault.impactYawTwist * (1 - leadK));
      if (isLat) {
        const pErr = wantPrimary - state.roll;
        state.rollVel = clamp(state.rollVel + (pErr * 14 + (ffVel - state.rollVel) * 7.5 + fault.initAngMom.roll * leadK) * dt, -maxPriV, maxPriV);
        state.roll = clamp(state.roll + state.rollVel * dt, -maxRoll, maxRoll);
        const sErr = fault.impactPitchOffset - state.pitch;
        state.pitchVel = clamp(state.pitchVel + (sErr * 3.2 - state.pitchVel * 3.8 + fault.initAngMom.pitch * leadK) * dt, -maxSecV, maxSecV);
        state.pitch = clamp(state.pitch + state.pitchVel * dt, -maxPitch, maxPitch);
      } else {
        const pErr = wantPrimary - state.pitch;
        state.pitchVel = clamp(state.pitchVel + (pErr * 14 + (ffVel - state.pitchVel) * 7.5 + fault.initAngMom.pitch * leadK) * dt, -maxPriV, maxPriV);
        state.pitch = clamp(state.pitch + state.pitchVel * dt, -maxPitch, maxPitch);
        const sErr = fault.impactRollOffset - state.roll;
        state.rollVel = clamp(state.rollVel + (sErr * 3.2 - state.rollVel * 3.8 + fault.initAngMom.roll * leadK) * dt, -maxSecV, maxSecV);
        state.roll = clamp(state.roll + state.rollVel * dt, -maxRoll, maxRoll);
      }
      state.yawVel = clamp(state.yawVel + (wrapAngle(wantYaw - state.yaw) * 2.8 - state.yawVel * 4.2 + fault.initAngMom.yaw * leadK) * dt, -maxYawV, maxYawV);
      state.yaw = wrapAngle(state.yaw + state.yawVel * dt);

      // Update head lock smoothly into pelvis frame (no conflicting independent fall script).
      state.headYawVel += (wrapAngle(state.yaw - state.headYaw) * 2.4 - state.headYawVel * 5.2) * dt;
      state.headPitchVel += ((-0.26 - state.headPitch) * 2.4 - state.headPitchVel * 5.2) * dt;
      state.headYaw = wrapAngle(state.headYaw + state.headYawVel * dt);
      state.headPitch = clamp(state.headPitch + state.headPitchVel * dt, -0.72, 0.25);

      yxzUp(state.pitch, state.yaw, state.roll, _up);
      const totalTilt = Math.acos(clamp(_up.y, -1, 1));
      if (inInstab) {
        const iu = state.deathStageTime / Math.max(0.15, fault.instabilityDur);
        if ((fault.armTheta >= 0.26 && totalTilt >= 0.36 && iu >= 0.55) || (iu >= 1.0 && fault.armTheta >= 0.14) || iu >= 1.45) {
          state.deathCollapseT = 0;
          enterDeathStage('IRREVERSIBLE_TOPPLING');
        }
      } else if (inTopple) {
        const ch = clampPos(state.pelvis.x + _up.x * headArm, state.pelvis.z + _up.z * headArm, 16);
        const headY = state.pelvis.y + _up.y * headArm;
        const headFloor = groundAt(ch.x, ch.z) + 3.1 * scaleK;
        const onGround = state.pelvis.y <= pFloorNow + 0.55 * scaleK;
        const headHit = headY <= headFloor + 0.18 * scaleK && totalTilt >= 1.26;
        const tiltLanded = onGround && headY <= headFloor + 0.90 * scaleK && totalTilt >= 1.36;
        const timedOut = state.deathCollapseT >= 8.0 * rt && totalTilt >= 1.26;
        if (headHit || tiltLanded || timedOut) {
          const uhMag = Math.hypot(_up.x, _up.z);
          if (uhMag > 0.15) {
            state.deathFallDir.x = _up.x / uhMag;
            state.deathFallDir.z = _up.z / uhMag;
          }
          // Heavy sluggish metal-on-concrete bounce (pin pelvis near crash site).
          state.pelvisVel.x *= 0.14;
          state.pelvisVel.z *= 0.14;
          state.pelvisVel.y = Math.min(8 * rt, Math.abs(state.pelvisVel.y) * 0.10);
          state.rollVel = -state.rollVel * 0.12;
          state.pitchVel = -state.pitchVel * 0.12;
          state.yawVel *= 0.20;
          state.deathSettleT = 0;
          state.deathPodDue = state.age + 0.16 * fault.audioTimingJitter;
          enterDeathStage('IMPACT_SETTLING');
          if (!state.deathImpactFired) {
            state.deathImpactFired = true;
            const ig = groundAt(ch.x, ch.z);
            state.deathImpactPos.x = ch.x; state.deathImpactPos.y = ig; state.deathImpactPos.z = ch.z;
            fireDeathPart('knee', state.pelvis.x + state.deathFallDir.x * stanceR * 0.35, state.pelvis.z + state.deathFallDir.z * stanceR * 0.35, 0.32);
            fireDeathPart('pelvis', state.pelvis.x, state.pelvis.z, 0.55);
            fireDeathPart('helmet', ch.x, ch.z, 0.95);
            onDeathImpact?.(state, {
              pelvisX: state.pelvis.x, pelvisZ: state.pelvis.z,
              headX: ch.x, headZ: ch.z, y: ig,
              fallDirX: state.deathFallDir.x, fallDirZ: state.deathFallDir.z, scaleK, H,
            });
          }
        }
      }
    } else if (inSettle) {
      // Heavy damped settling at the crash site (pelvis stays pinned so wreckage never slides away from impact).
      const skid = Math.exp(-11.5 * dt);
      state.pelvisVel.x *= skid;
      state.pelvisVel.z *= skid;
      state.pelvisVel.y += (-gEff * 1.05 - state.pelvisVel.y * 3.8) * dt;
      state.pelvis.x += state.pelvisVel.x * dt;
      state.pelvis.z += state.pelvisVel.z * dt;
      state.pelvis.y += state.pelvisVel.y * dt;
      const pFloorNow = groundAt(state.pelvis.x, state.pelvis.z) + 2.30 * scaleK;
      if (state.pelvis.y <= pFloorNow) {
        state.pelvis.y = pFloorNow;
        if (state.pelvisVel.y < -1.5) state.pelvisVel.y = -state.pelvisVel.y * 0.08;
        else state.pelvisVel.y = 0;
      }
      const rAcc = (fault.targetRoll - state.roll) * (isLat ? 6.2 : 4.2) - state.rollVel * 6.8;
      const pAcc = (fault.targetPitch - state.pitch) * (isLat ? 4.2 : 6.2) - state.pitchVel * 6.8;
      state.rollVel = clamp(state.rollVel + rAcc * dt, -0.95 / rt, 0.95 / rt);
      state.pitchVel = clamp(state.pitchVel + pAcc * dt, -0.95 / rt, 0.95 / rt);
      state.yawVel *= Math.exp(-6.5 * dt);
      state.roll = clamp(state.roll + state.rollVel * dt, -maxRoll, maxRoll);
      state.pitch = clamp(state.pitch + state.pitchVel * dt, -maxPitch, maxPitch);
      state.yaw = wrapAngle(state.yaw + state.yawVel * dt);
      state.headYawVel *= Math.exp(-7.0 * dt);
      state.headPitchVel *= Math.exp(-7.0 * dt);
      state.headYaw = wrapAngle(state.headYaw + state.headYawVel * dt);
      state.headPitch = clamp(state.headPitch + state.headPitchVel * dt, -0.72, 0.25);
    }

    yxzUp(state.pitch, state.yaw, state.roll, _up);
    const totalTilt = Math.acos(clamp(_up.y, -1, 1));
    if (state.deathImpactFired && state.age >= state.deathPodDue) {
      const ch = clampPos(state.pelvis.x + _up.x * headArm, state.pelvis.z + _up.z * headArm, 16);
      fireDeathPart('pods', ch.x - state.deathFallDir.z * 3.2 * scaleK, ch.z + state.deathFallDir.x * 3.2 * scaleK, 0.36);
    }

    // Transform all 3 locked rigid articulated leg sub-assemblies via orthogonal 3D rotations only.
    // Knee (j1) and hock (j2) internal angles stay strictly locked (0.000 rad bend); only the single hip socket (j0)
    // yields unilaterally against ground penetration during toppling, and drops/rolls airborne beams during settling.
    yxzBasis(state.pitch, state.yaw, state.roll, _R);
    const settlingNow = state.deathStage === 'IMPACT_SETTLING';
    const maxHipElV = 1.25 / rt;
    const maxHipTwistV = 1.75 / rt;
    let maxLegAboveGround = 0;
    let maxHipOmega = 0;

    // Exact shortest rotation around chord u = normalize(chord) that lays the coplanar S-bow knee horizontal (k_rot.y = 0).
    const flatTwistErr = (knee, chord, cState, legIdx) => {
      const cLen = Math.hypot(chord.x, chord.y, chord.z);
      if (cLen < 1e-3) return 0;
      const ux = chord.x / cLen, uy = chord.y / cLen, uz = chord.z / cLen;
      const proj = knee.x * ux + knee.y * uy + knee.z * uz;
      const kx = knee.x - ux * proj, ky = knee.y - uy * proj, kz = knee.z - uz * proj;
      const kLen = Math.hypot(kx, ky, kz);
      if (kLen < 1.5 * scaleK) return 0;
      const e1x = kx / kLen, e1y = ky / kLen, e1z = kz / kLen;
      const e2y = uz * e1x - ux * e1z;
      let dT = Math.atan2(-e1y, e2y);
      if (dT > Math.PI * 0.5) dT -= Math.PI;
      if (dT < -Math.PI * 0.5) dT += Math.PI;
      if (Math.abs(Math.abs(dT) - Math.PI * 0.5) < 0.10) {
        const sg = cState.twistSign || (fault.legLateralBias[legIdx] >= 0 ? 1 : -1);
        dT = sg * Math.PI * 0.5;
      }
      if (!cState.twistSign && Math.abs(dT) > 0.08) cState.twistSign = Math.sign(dT);
      return dT;
    };

    for (let i = 0; i < 3; i++) {
      const L = legs[i];
      const c = chains[i];
      const { j0, j1, j2, j3 } = L.joints;
      hipWorld(i, _hip);
      const g0 = groundAt(_hip.x, _hip.z) + 0.72 * scaleK;
      j0.x = _hip.x; j0.y = Math.max(_hip.y, g0); j0.z = _hip.z;

      // Orthogonal order: R_pel -> hipAz(UP) -> hipEl(perp) -> hipTwist(chord) so axial flank-roll preserves j3 exactly.
      let hx = 1, hz = 0;
      const buildOffsets = (az, el, twist) => {
        mulR(_R, c.locJ1.x, c.locJ1.y, c.locJ1.z, _w1);
        mulR(_R, c.locJ2.x, c.locJ2.y, c.locJ2.z, _w2);
        mulR(_R, c.locJ3.x, c.locJ3.y, c.locJ3.z, _w3);
        mulR(_R, c.locP1.x, c.locP1.y, c.locP1.z, _wp1);
        mulR(_R, c.locP2.x, c.locP2.y, c.locP2.z, _wp2);
        mulR(_R, c.locP3.x, c.locP3.y, c.locP3.z, _wp3);
        if (az !== 0) {
          rotAxisInPlace(_w1, 0, 1, 0, az); rotAxisInPlace(_w2, 0, 1, 0, az); rotAxisInPlace(_w3, 0, 1, 0, az);
          rotAxisInPlace(_wp1, 0, 1, 0, az); rotAxisInPlace(_wp2, 0, 1, 0, az); rotAxisInPlace(_wp3, 0, 1, 0, az);
        }
        const hLen = Math.hypot(_w3.x, _w3.z);
        hx = hLen > 1e-3 ? _w3.x / hLen : c.kneeDirX;
        hz = hLen > 1e-3 ? _w3.z / hLen : c.kneeDirZ;
        if (el !== 0) {
          rotAxisInPlace(_w1, -hz, 0, hx, el); rotAxisInPlace(_w2, -hz, 0, hx, el); rotAxisInPlace(_w3, -hz, 0, hx, el);
          rotAxisInPlace(_wp1, -hz, 0, hx, el); rotAxisInPlace(_wp2, -hz, 0, hx, el); rotAxisInPlace(_wp3, -hz, 0, hx, el);
        }
        if (twist !== 0) {
          const cLen = Math.hypot(_w3.x, _w3.y, _w3.z) || 1;
          const ux = _w3.x / cLen, uy = _w3.y / cLen, uz = _w3.z / cLen;
          rotAxisInPlace(_w1, ux, uy, uz, twist); rotAxisInPlace(_w2, ux, uy, uz, twist); rotAxisInPlace(_w3, ux, uy, uz, twist);
          rotAxisInPlace(_wp1, ux, uy, uz, twist); rotAxisInPlace(_wp2, ux, uy, uz, twist); rotAxisInPlace(_wp3, ux, uy, uz, twist);
        }
      };

      buildOffsets(c.hipAz, c.hipEl, c.hipTwist);
      const bowUpNow = _w1.y - _w3.y * 0.36;
      const g1Near = groundAt(j0.x + _w1.x, j0.z + _w1.z) + 0.66 * scaleK;
      // Downhill curved S-bow leg whose knee approaches the ground rotates onto its flank at the hip socket
      // instead of pole-vaulting its foot skyward (knee/hock internal angles remain 100% locked!).
      const needPreRoll = !settlingNow && totalTilt > 0.36 && (j0.y + _w1.y < g1Near + H * 0.42) && bowUpNow < -0.5 * scaleK;
      if (needPreRoll) {
        const dT = flatTwistErr(_w1, _w3, c, i);
        const twRate = clamp(dT * 4.8, -maxHipTwistV, maxHipTwistV);
        c.hipTwistVel += (twRate - c.hipTwistVel) * Math.min(1, dt * 10);
        c.hipTwist = clamp(c.hipTwist + c.hipTwistVel * dt, -2.2, 2.2);
      } else if (settlingNow) {
        // Unpowered hip sockets let elevated rigid curved legs drop & roll flat onto their flank (zero knee bending!).
        const cmH = Math.hypot(_w1.x * 0.42 + _w2.x * 0.38 + _w3.x * 0.20, _w1.z * 0.42 + _w2.z * 0.38 + _w3.z * 0.20);
        const elAcc = -((gEff * 2.4) / Math.max(36, legLen * 0.40)) * Math.max(0.40, cmH / legLen) - c.hipElVel * (0.48 / rt);
        c.hipElVel = clamp(c.hipElVel + elAcc * dt, -maxHipElV, maxHipElV * 0.45);
        c.hipEl = clamp(c.hipEl + c.hipElVel * dt, -1.35, 1.35);

        const dT = flatTwistErr(_w1, _w3, c, i);
        const twAcc = dT * 8.5 - c.hipTwistVel * 4.2;
        c.hipTwistVel = clamp(c.hipTwistVel + twAcc * dt, -maxHipTwistV, maxHipTwistV);
        c.hipTwist = clamp(c.hipTwist + c.hipTwistVel * dt, -2.2, 2.2);
      }

      // Unilateral terrain-clearance solver via exact orthogonal hip twist (for downward knee bow) + hip elevation.
      buildOffsets(c.hipAz, c.hipEl, c.hipTwist);
      let hitGroundThisTick = false;
      for (let it = 0; it < 6; it++) {
        // If a downward-bowing knee drives penetration, roll the rigid bow onto its flank first.
        const g1Chk = groundAt(j0.x + _w1.x, j0.z + _w1.z) + 0.66 * scaleK;
        const bowChk = _w1.y - _w3.y * 0.36;
        if (j0.y + _w1.y < g1Chk && bowChk < -0.25 * scaleK) {
          const dT = flatTwistErr(_w1, _w3, c, i);
          if (Math.abs(dT) > 1e-3) {
            c.hipTwist = clamp(c.hipTwist + clamp(dT * 0.85, -0.35, 0.35), -2.2, 2.2);
            buildOffsets(c.hipAz, c.hipEl, c.hipTwist);
          }
        }
        let maxDEl = 0;
        const checkPt = (wx, wy, wz, rad) => {
          const sx = j0.x + wx, sy = j0.y + wy, sz = j0.z + wz;
          const needY = groundAt(sx, sz) + rad * scaleK;
          const err = needY - sy;
          if (err > 1e-4) {
            const rAlong = Math.max(6 * scaleK, wx * hx + wz * hz);
            const dEl = clamp((err / rAlong) * 1.04, 0, 0.28);
            if (dEl > maxDEl) maxDEl = dEl;
          }
        };
        checkPt(_w1.x, _w1.y, _w1.z, 0.66);
        checkPt(_w2.x, _w2.y, _w2.z, 0.48);
        checkPt(_w3.x, _w3.y, _w3.z, 0.34);
        checkPt(_wp3.x, _wp3.y, _wp3.z, 0.32);
        for (let s = 1; s <= 5; s++) {
          const t = s / 6, omt = 1 - t;
          const b1 = 3 * omt * omt * t, b2 = 3 * omt * t * t, b3 = t * t * t;
          checkPt(_wp1.x * b1 + _wp2.x * b2 + _wp3.x * b3, _wp1.y * b1 + _wp2.y * b2 + _wp3.y * b3, _wp1.z * b1 + _wp2.z * b2 + _wp3.z * b3, 0.68 - 0.36 * t);
        }
        if (maxDEl <= 1e-5) break;
        hitGroundThisTick = true;
        c.hipEl = clamp(c.hipEl + maxDEl, -1.35, 1.35);
        buildOffsets(c.hipAz, c.hipEl, c.hipTwist);
      }

      // If a swinging rigid leg tip pokes past the diorama slab edge, rotate azimuth rigidly at hip j0 (never bending knee!).
      if (!isInside(j0.x + _w3.x, j0.z + _w3.z)) {
        for (let step = 1; step <= 8; step++) {
          const off = step * 0.09;
          let saved = false;
          for (const sg of [1, -1]) {
            buildOffsets(c.hipAz + sg * off, c.hipEl, c.hipTwist);
            if (isInside(j0.x + _w3.x, j0.z + _w3.z)) { c.hipAz += sg * off; saved = true; break; }
          }
          if (saved) break;
        }
        // Re-check terrain elevation once after azimuth shift.
        let fixEl = 0;
        const g3t = groundAt(j0.x + _w3.x, j0.z + _w3.z) + 0.34 * scaleK;
        if (j0.y + _w3.y < g3t) fixEl = Math.max(fixEl, (g3t - (j0.y + _w3.y)) / Math.max(4 * scaleK, Math.hypot(_w3.x, _w3.z)) * 1.05);
        if (fixEl > 1e-4) {
          c.hipEl = clamp(c.hipEl + fixEl, -1.35, 1.35);
          buildOffsets(c.hipAz, c.hipEl, c.hipTwist);
        }
      }

      if (hitGroundThisTick && settlingNow) {
        if (c.hipElVel < -0.18) {
          const partName = c.rank === 2 ? 'upper_leg' : 'knee';
          fireDeathPart(partName, j0.x + _w3.x, j0.z + _w3.z, 0.34);
          if (!c.footHitFired) {
            c.footHitFired = true;
            fireDeathPart(`foot_${i}`, j0.x + _w3.x, j0.z + _w3.z, 0.28);
          }
          c.hipElVel = -c.hipElVel * 0.12;
        } else if (c.hipElVel < 0) {
          c.hipElVel = 0;
        }
      }

      j1.x = j0.x + _w1.x; j1.y = j0.y + _w1.y; j1.z = j0.z + _w1.z;
      j2.x = j0.x + _w2.x; j2.y = j0.y + _w2.y; j2.z = j0.z + _w2.z;
      j3.x = j0.x + _w3.x; j3.y = j0.y + _w3.y; j3.z = j0.z + _w3.z;

      const bz = L.bezier;
      bz.p0.x = j0.x; bz.p0.y = j0.y; bz.p0.z = j0.z;
      bz.p1.x = j0.x + _wp1.x; bz.p1.y = j0.y + _wp1.y; bz.p1.z = j0.z + _wp1.z;
      bz.p2.x = j0.x + _wp2.x; bz.p2.y = j0.y + _wp2.y; bz.p2.z = j0.z + _wp2.z;
      bz.p3.x = j0.x + _wp3.x; bz.p3.y = j0.y + _wp3.y; bz.p3.z = j0.z + _wp3.z;
      // Extreme-spike last-resort Bezier clearance (joints j0..j3 stay 100% untouched & rigid!).
      for (let s = 1; s <= 5; s++) {
        const t = s / 6, omt = 1 - t;
        const b0 = omt * omt * omt, b1 = 3 * omt * omt * t, b2 = 3 * omt * t * t, b3 = t * t * t;
        const sx = bz.p0.x * b0 + bz.p1.x * b1 + bz.p2.x * b2 + bz.p3.x * b3;
        const sy = bz.p0.y * b0 + bz.p1.y * b1 + bz.p2.y * b2 + bz.p3.y * b3;
        const sz = bz.p0.z * b0 + bz.p1.z * b1 + bz.p2.z * b2 + bz.p3.z * b3;
        const needY = groundAt(sx, sz) + (0.64 - 0.32 * t) * scaleK;
        if (sy < needY) {
          const wMid = Math.max(0.28, b1 + b2);
          const lift = (needY - sy) / wMid;
          bz.p1.y += lift * (b1 / wMid);
          bz.p2.y += lift * (b2 / wMid);
        }
      }

      const g1 = groundAt(j1.x, j1.z) + 0.66 * scaleK;
      const g2 = groundAt(j2.x, j2.z) + 0.48 * scaleK;
      const g3 = groundAt(j3.x, j3.z) + 0.34 * scaleK;
      if (j1.y <= g1 + 0.9 * scaleK && c.prevJ1Y > g1 + 0.9 * scaleK) {
        fireDeathPart('knee', j1.x, j1.z, 0.32);
      }
      if (!c.anchored && j3.y <= g3 + 0.7 * scaleK && (j3.y - c.prevJ3Y) / Math.max(1e-3, dt) < -6.0) {
        fireDeathPart(c.rank === 2 ? 'upper_leg' : `foot_${i}`, j3.x, j3.z, 0.34);
      }
      c.prevJ1Y = j1.y;
      c.prevJ3Y = j3.y;

      // Keep downhill foot anchored only while planted at low tilt; release cleanly once uphill lifts or shear takes over.
      const stillPlanted = !settlingNow && c.rank < 2 && totalTilt < 0.72 && c.hipEl < 0.08
        && bz.p3.y <= groundAt(bz.p3.x, bz.p3.z) + ankleOffY + 1.2 * scaleK;
      c.anchored = stillPlanted;
      L.anchored = stillPlanted;
      c.unanchorBlend = clamp(c.unanchorBlend + (stillPlanted ? -dt * 6 : dt * 6), 0, 1);
      const fPos = isInside(bz.p3.x, bz.p3.z) ? bz.p3 : clampPos(bz.p3.x, bz.p3.z, 10);
      L.x = fPos.x; L.z = fPos.z;
      const legUpDot = clamp((bz.p2.y - bz.p3.y) / Math.max(4, Math.hypot(bz.p2.x - bz.p3.x, bz.p2.y - bz.p3.y, bz.p2.z - bz.p3.z)), 0.08, 1.0);
      const gFoot = groundAt(L.x, L.z);
      const yAnch = Math.max(gFoot, bz.p3.y - ankleOffY);
      const yFree = Math.max(gFoot + 0.22 * scaleK, bz.p3.y - ankleOffY * legUpDot * (1 - 0.85 * c.unanchorBlend) - 0.08 * scaleK);
      L.y = yAnch + (yFree - yAnch) * c.unanchorBlend;
      L.lockX = L.x; L.lockY = L.y; L.lockZ = L.z;

      // Keep Rapier telemetry q strictly synced with locked knee/hock angles.
      L.q.az = clamp(c.lockQ.az + c.hipAz, LEG_JOINT_LIMITS.azMin, LEG_JOINT_LIMITS.azMax);
      L.q.el = clamp(c.lockQ.el + c.hipEl, LEG_JOINT_LIMITS.elMin, LEG_JOINT_LIMITS.elMax);
      L.q.knee = c.lockQ.knee;
      L.q.hock = c.lockQ.hock;
      L.qd.az = 0; L.qd.el = c.hipElVel; L.qd.knee = 0; L.qd.hock = 0;

      const pdl = Math.hypot(_w3.x, _w3.z);
      if (pdl > 2.0) {
        const pAlpha = Math.min(1, dt * 8.0);
        const pnx = L.planeDir.x + (_w3.x / pdl - L.planeDir.x) * pAlpha;
        const pnz = L.planeDir.z + (_w3.z / pdl - L.planeDir.z) * pAlpha;
        const pnl = Math.hypot(pnx, pnz) || 1;
        L.planeDir.x = pnx / pnl; L.planeDir.z = pnz / pnl;
      }

      // Sweep crushing buildings under falling rigid legs during toppling (throttled per leg).
      if (state.deathStage === 'IRREVERSIBLE_TOPPLING' && state.age - fault.legSweepAt[i] >= 0.12) {
        fault.legSweepAt[i] = state.age;
        onLegSweep?.(state, L);
      }

      const e1 = Math.abs(Math.hypot(j1.x - j0.x, j1.y - j0.y, j1.z - j0.z) - L1);
      const e2 = Math.abs(Math.hypot(j2.x - j1.x, j2.y - j1.y, j2.z - j1.z) - L2);
      const e3 = Math.abs(Math.hypot(j3.x - j2.x, j3.y - j2.y, j3.z - j2.z) - L3);
      state.metrics.maxSegLenErr = Math.max(state.metrics.maxSegLenErr, e1, e2, e3);
      const kErr = Math.abs(jointBendAngle(j0, j1, j2) - c.lockKneeRad);
      const hErr = Math.abs(jointBendAngle(j1, j2, j3) - c.lockHockRad);
      state.metrics.maxDeathKneeErr = Math.max(state.metrics.maxDeathKneeErr || 0, kErr);
      state.metrics.maxDeathHockErr = Math.max(state.metrics.maxDeathHockErr || 0, hErr);
      maxLegAboveGround = Math.max(maxLegAboveGround, j1.y - g1, j2.y - g2, j3.y - g3);
      maxHipOmega = Math.max(maxHipOmega, Math.abs(c.hipElVel), Math.abs(c.hipTwistVel));
    }

    state.deathAngle = totalTilt;
    state.deathAngVel = Math.hypot(state.rollVel, state.pitchVel);

    if (settlingNow && state.deathSettleT >= 0.72) {
      const upIdx = fault.failOrder[2] ?? 2;
      fireDeathPart('upper_leg', legs[upIdx].x, legs[upIdx].z, 0.30);
    }

    const legsRested = (maxLegAboveGround <= 3.6 * scaleK && maxHipOmega <= 0.08) || state.deathSettleT >= 2.8;
    if (settlingNow && state.deathSettleT >= 1.0 && legsRested) {
      state.dead = true;
      state.done = false;
      state.coreGlow = 0;
      state.chargeK = 0;
      state.podConverge = 0;
      state.speed = 0;
      state.pelvisVel.x = state.pelvisVel.y = state.pelvisVel.z = 0;
      state.yawVel = state.pitchVel = state.rollVel = 0;
      state.headYawVel = state.headPitchVel = 0;
      state.deathControl.motorTorqueK = 0;
      state.deathControl.balanceGainK = 0;
      state.deathControl.jointStiffnessK = 2.0;
      state.deathControl.jointLocked = true;
      state.deathFault = null;
      enterDeathStage('DEAD');
      setPhase('DEAD', Infinity);
      onDeathSettled?.(state);
    }
  }

  function step(rawDt, simTime = null) {
    if (state.done || state.dead || !(rawDt > 0)) return;
    if (Number.isFinite(simTime) && simTime + 1e-6 < state.startTime) return;
    const dt = Math.min(rawDt, 0.05);
    state.age += dt;
    state.phaseTime += dt;
    state.attackCooldown = Math.max(0, state.attackCooldown - dt);
    if (state.phase === 'DYING') {
      stepDying(dt);
      return;
    }
    let crouchRatio = 0;

    // 1. ATMOSPHERIC_ANOMALY — dark convective storm cap & ominous hum before first bolt
    if (state.phase === 'ATMOSPHERIC_ANOMALY') {
      state.submerged = true;
      state.emergeK = 0;
      state.coreGlow = 0;
      if (!state.anomalyFired) {
        state.anomalyFired = true;
        onAnomaly?.(state, emergeX, emergeG, emergeZ, emergeR);
      }
      if (state.phaseTime >= state.phaseDur) {
        setPhase('LIGHTNING', lightningDur);
      }
      updateMuzzleAndAim(dt);
      solveConstrained3LinkIK(dt, 0.5, false);
      return;
    }

    // 2. LIGHTNING: monumental branching cloud-to-ground electrical arrival + precursor heave
    if (state.phase === 'LIGHTNING') {
      state.submerged = true;
      state.emergeK = 0;
      state.coreGlow = 0;
      while (state.strikesFired < bolts.length && state.phaseTime >= bolts[state.strikesFired].at) {
        const b = bolts[state.strikesFired++];
        state.metrics.lightningStrikes++;
        const gy = groundAt(b.x, b.z);
        onLightningStrike?.(state, {
          x: b.x, y: gy, z: b.z,
          topY: gy + Math.min(600, Math.max(300, 300 + 0.6 * H)),
          intensity: b.intensity,
          seed: b.seed,
          primary: b.primary,
          returnStrokes: b.returnStrokes,
          H,
          scaleK,
        });
      }
      // Subsurface pressure begins bulging ground slightly after the primary strike hits
      const uL = clamp(state.phaseTime / Math.max(0.2, lightningDur), 0, 1);
      if (uL > 0.65) {
        state.smoothHeave = (uL - 0.65) / 0.35 * (H * 0.012) * ALIEN_TUNING.heaveScale;
        onHeave?.(state, emergeX, emergeZ, emergeR * 1.28, state.smoothHeave);
      }
      if (state.phaseTime >= lightningDur) {
        setPhase('EMERGENCE', emergenceDur);
      }
      updateMuzzleAndAim(dt);
      solveConstrained3LinkIK(dt, 0.5, false);
      return;
    }

    // 3. EMERGENCE: Strict 5-Phase Contact-Driven Subterranean Mechanical Emergence:
    //    Phase I  (PRESSURE)  : 100% buried; body churns & bulges prefractured asphalt lattice
    //    Phase II (LEG_1)     : Leg 0 pierces upward against material resistance -> snaps slabs -> stabs & locks
    //    Phase III (LEG_2/3)  : Legs 1 then 2 sequentially break through one-by-one while head stays buried
    //    Phase IV (SELF_LIFT) : All 3 locked spiked legs push down & hoist obsidian head through central crust
    //    Phase V  (SETTLE)    : Weight-transfer banking, fracture collapse & persistent terrain settlement
    if (state.phase === 'EMERGENCE') {
      const gNow = groundAt(emergeX, emergeZ);
      state.emergeStageTime += dt;

      // Spawn the prefractured breakable asphalt lattice & fissures immediately on Phase I entry
      if (!state.fractureFired) {
        state.fractureFired = true;
        onFracture?.(state, emergeX, emergeZ, emergeR * 1.28, state.seed ^ 0x451e);
      }

      const buriedPelvisY = gNow - H * 0.36; // Keeps teardrop crown (pelvis + 0.277*H) completely buried!
      const headCrownOffset = H * 0.19;

      // Build authoritative 3D subsurface collision proxies for the breakable lattice + MPM soil solver
      const prx = state.subsurfaceProxies;
      prx.pressureOnly = state.emergeStage === 'PRESSURE';
      prx.head.x = state.pelvis.x;
      prx.head.y = state.pelvis.y + headCrownOffset;
      prx.head.z = state.pelvis.z;
      prx.head.vx = state.pelvisVel.x;
      prx.head.vy = state.pelvisVel.y;
      prx.head.vz = state.pelvisVel.z;
      prx.head.pushing = state.emergeStage === 'SELF_LIFT';

      for (let i = 0; i < 3; i++) {
        const L = legs[i];
        const lp = prx.legs[i];
        lp.tipX = L.x; lp.tipY = L.y; lp.tipZ = L.z;
        lp.midX = (L.joints.j1.x + L.joints.j2.x) * 0.5;
        lp.midY = (L.joints.j1.y + L.joints.j2.y) * 0.5;
        lp.midZ = (L.joints.j1.z + L.joints.j2.z) * 0.5;
        lp.vx = (L.goalX - L.startX) * 0.35;
        lp.vy = Math.max(4, L.vy);
        lp.vz = (L.goalZ - L.startZ) * 0.35;
        lp.pushing = false;
      }

      const activeLegRank = state.emergeStage === 'LEG_1' ? 0
        : state.emergeStage === 'LEG_2' ? 1
        : state.emergeStage === 'LEG_3' ? 2 : -1;
      if (activeLegRank >= 0) {
        prx.legs[legOrder[activeLegRank]].pushing = true;
        // Next buried leg begins pressing subtly underneath its ground sector before its turn to breach!
        if (activeLegRank < 2) {
          const nextIdx = legOrder[activeLegRank + 1];
          const nL = legs[nextIdx];
          const nlp = prx.legs[nextIdx];
          nlp.tipX = nL.startX + (nL.goalX - nL.startX) * 0.55;
          nlp.tipZ = nL.startZ + (nL.goalZ - nL.startZ) * 0.55;
          nlp.tipY = gNow - 2.2 + Math.sin(state.age * 7.5) * 1.4;
          nlp.pushing = true;
        }
      } else if (state.emergeStage === 'PRESSURE') {
        // Phase I: buried head & folded knees churn upward under intact asphalt lattice
        const churn = Math.sin(state.emergeStageTime * 5.2);
        prx.head.y = gNow - H * 0.08 + churn * H * 0.025;
        for (let i = 0; i < 3; i++) {
          const lp = prx.legs[i];
          lp.tipX = legs[i].startX + (legs[i].goalX - legs[i].startX) * 0.45;
          lp.tipZ = legs[i].startZ + (legs[i].goalZ - legs[i].startZ) * 0.45;
          lp.tipY = gNow - 3.5 + Math.sin(state.emergeStageTime * 6.0 + i * 2.1) * 1.8;
          lp.pushing = true;
        }
      }

      // Solve real subsurface contact & receive material resistance feedback from the breakable lattice!
      const fb = onSubsurfaceStep?.(state, prx, dt) || { headResistance: 0, legResistance: [0, 0, 0], maxLift: 0 };
      const curResist = activeLegRank >= 0
        ? (fb.legResistance?.[legOrder[activeLegRank]] || 0)
        : state.emergeStage === 'SELF_LIFT' ? (fb.headResistance || 0) : 0.35;
      state.emergeResistance = curResist;

      // Continuous terrain heave synchronized strictly to physical subsurface displacement & lattice uplift
      const rawHeave = (state.emergeStage === 'PRESSURE'
        ? smooth(clamp(state.emergeStageTime / pressureDur, 0, 1)) * (0.048 * H)
        : (state.emergeStage === 'LEG_1' || state.emergeStage === 'LEG_2' || state.emergeStage === 'LEG_3')
          ? (0.056 + 0.022 * clamp((fb.maxLift || 0) / Math.max(4, H * 0.06), 0, 1)) * H
          : state.emergeStage === 'SELF_LIFT'
            ? (0.075 * (1 - 0.65 * state.emergeLiftProg)) * H
            : (0.024 * Math.max(0, 1 - state.emergeStageTime / settleDur)) * H) * ALIEN_TUNING.heaveScale;
      const doneHeave = state.emergeStage === 'SETTLE' && state.emergeStageTime > settleDur * 0.85;
      state.smoothHeave = doneHeave ? 0 : (state.smoothHeave + (Math.min(rawHeave, 0.085 * H * ALIEN_TUNING.heaveScale) - state.smoothHeave) * Math.min(1, dt * 6.5));
      onHeave?.(state, emergeX, emergeZ, emergeR * 1.28, state.smoothHeave);

      // Keep already-planted legs hard-locked to their street puncture coordinates
      let plantedCount = 0;
      let supX = 0, supZ = 0;
      for (let i = 0; i < 3; i++) {
        const L = legs[i];
        if (L.plantedOnEmerge) {
          plantedCount++;
          supX += L.x; supZ += L.z;
          L.x = L.lockX; L.z = L.lockZ; L.y = L.lockY = groundAt(L.x, L.z);
          L.load = state.emergeStage === 'SELF_LIFT' ? 0.85 : 0.45;
        } else if (activeLegRank < 0 || legOrder[activeLegRank] !== i) {
          L.y = gNow - H * 0.18;
        }
      }

      let anyUnfolding = false;
      if (state.emergeStage === 'PRESSURE') {
        state.submerged = true;
        state.emergeK = 0;
        state.coreGlow = 0;
        state.pelvis.y = buriedPelvisY - H * 0.04 + Math.sin(state.emergeStageTime * 5.2) * H * 0.015;
        if (state.emergeStageTime >= pressureDur) {
          state.emergeStage = 'LEG_1';
          state.emergeStageTime = 0;
        }
      } else if (activeLegRank >= 0) {
        // Phases II & III: STRICTLY SEQUENTIAL one-leg-at-a-time breakthrough under material resistance!
        anyUnfolding = true;
        state.submerged = false;
        const idx = legOrder[activeLegRank];
        const L = legs[idx];
        const prevY = L.y;
        if (!L.breachFired) {
          L.breachFired = true;
          L.x = L.startX; L.z = L.startZ; L.y = gNow - H * 0.18;
          L.emergeProg = 0; L.emergeArchBlend = 1;
          onLegBreach?.(state, L.idx, L.startX + (L.goalX - L.startX) * 0.45, gNow, L.startZ + (L.goalZ - L.startZ) * 0.45);
        }
        // Real material resistance slows/strains the leg motor until asphalt bonds snap!
        const resistDrag = 1 + 2.2 * (fb.legResistance?.[idx] || 0);
        const effLegDur = Math.max(0.25, legDeployDur / Math.max(0.4, ALIEN_TUNING.legDeploySpeed));
        state.emergeLegProg[activeLegRank] = clamp(state.emergeLegProg[activeLegRank] + (dt / effLegDur) / resistDrag, 0, 1);
        const lu = state.emergeLegProg[activeLegRank];
        const s = smooth(lu);
        L.emergeProg = lu;
        // Single C1-continuous cubic-Bezier curved-leg arc: bursts upward -> arches high over rim -> stabs cleanly into ground!
        const rU = smooth(clamp((lu - 0.10) / 0.90, 0, 1));
        const rFrac = rU + Math.sin(rU * Math.PI) * 0.10 * (1 - rU * 0.5);
        L.x = L.startX + (L.goalX - L.startX) * rFrac;
        L.z = L.startZ + (L.goalZ - L.startZ) * rFrac;
        const ilu = 1 - lu;
        L.y = ilu * ilu * ilu * (gNow - H * 0.18)
            + 3 * ilu * ilu * lu * (gNow + H * 0.34)
            + 3 * ilu * lu * lu * (gNow + H * 0.32)
            + lu * lu * lu * L.goalY;
        L.vy = (L.y - prevY) / Math.max(0.016, dt);
        L.conduitPulse = 0.55 + 0.45 * (fb.legResistance?.[idx] || 0);
        // Keep head/pelvis strictly submerged while legs fight & anchor!
        const targetBuriedY = buriedPelvisY + (plantedCount * 0.015 * H);
        state.pelvisVel.y += ((targetBuriedY - state.pelvis.y) * 12 - state.pelvisVel.y * 5) * dt;
        state.pelvis.y += state.pelvisVel.y * dt;
        state.emergeK = 0.08 + 0.06 * (activeLegRank + s);
        state.coreGlow = 0.04;

        if (lu >= 1) {
          L.plantedOnEmerge = true;
          L.anchored = true;
          L.cycle = 'WEIGHT_TRANSFER';
          L.cycleT = 0;
          L.x = L.lockX = L.goalX;
          L.z = L.lockZ = L.goalZ;
          L.y = L.lockY = groundAt(L.x, L.z);
          sampleNormal(L.x, L.z, L.normal);
          L.conduitPulse = 1.0;
          state.metrics.steps++;
          plantedCount++;
          supX += L.x; supZ += L.z;
          onFootContact?.({
            unitId: state.id, seed: state.seed, leg: L.idx, time: state.age,
            x: L.x, y: L.y, z: L.z, bodyX: state.pelvis.x, bodyZ: state.pelvis.z,
            nx: L.normal.x, ny: L.normal.y, nz: L.normal.z,
            yaw: L.footYaw, padR: padR * 0.72, lobes: 3, vy: -9 * timeScale, emergence: true,
            load: massKt * 1000 * 0.64, loadK, material: surfaceAt(L.x, L.z),
            duration: baseSwingDur * 2, crushed: [], scaleK, H,
          });
          // Strictly sequential handoff to the next leg, or Phase IV mechanical self-lifting after leg 3 locks!
          state.emergeStage = activeLegRank === 0 ? 'LEG_2' : activeLegRank === 1 ? 'LEG_3' : 'SELF_LIFT';
          state.emergeStageTime = 0;
        }
      } else if (state.emergeStage === 'SELF_LIFT') {
        // Phase IV: All 3 spiked legs press down & mechanically hoist the dark head through the central broken crust!
        state.submerged = false;
        const headDrag = 1 + 1.8 * (fb.headResistance || 0);
        state.emergeLiftProg = clamp(state.emergeLiftProg + (dt / liftDur) / headDrag, 0, 1);
        const lu = smooth(state.emergeLiftProg);
        state.emergeK = 0.26 + 0.70 * lu;
        const targetY = buriedPelvisY * (1 - lu) + (gNow + pelvisRestH) * lu;
        const kHoist = 24 / (timeScale * timeScale), cHoist = 5.6 / timeScale;
        state.pelvisVel.y += ((targetY - state.pelvis.y) * kHoist - state.pelvisVel.y * cHoist) * dt;
        state.pelvis.y += state.pelvisVel.y * dt;
        state.coreGlow = 0.04 + 0.14 * lu;

        // Atomic central ground excavation ONLY once the head dome physically pushes past ground level!
        if (!state.breachFired && state.emergeLiftProg >= 0.26) {
          state.breachFired = true;
          onBodyBreach?.(state, emergeX, gNow, emergeZ, emergeR);
        }
        if (state.emergeLiftProg >= 1) {
          state.emergeStage = 'SETTLE';
          state.emergeStageTime = 0;
          // Heavy weight-transfer banking shock as full mass settles onto the 3 spiked legs
          state.pelvisVel.y -= H * 0.085 / timeScale;
          state.rollVel += personality.bankSign * 0.58;
          state.pitchVel += 0.28;
          if (!state.settleFired) {
            state.settleFired = true;
            onSettle?.(state, emergeX, gNow, emergeZ, emergeR);
          }
        }
      } else {
        // Phase V: Full Emergence weight-transfer banking & structural settlement
        const su = clamp(state.emergeStageTime / settleDur, 0, 1);
        state.emergeK = 0.96 + 0.04 * su;
        const targetY = gNow + pelvisRestH;
        const kSet = 22 / (timeScale * timeScale), cSet = 5.4 / timeScale;
        state.pelvisVel.y += ((targetY - state.pelvis.y) * kSet - state.pelvisVel.y * cSet) * dt;
        state.pelvis.y += state.pelvisVel.y * dt;
        state.coreGlow = 0.18 + 0.14 * su;
        if (su >= 1) {
          for (let i = 0; i < 3; i++) {
            const L = legs[i];
            L.plantedOnEmerge = true; L.anchored = true; L.cycle = 'SUPPORT';
            L.x = L.lockX = L.goalX; L.z = L.lockZ = L.goalZ; L.y = L.lockY = groundAt(L.x, L.z);
          }
          state.submerged = false;
          state.emergeK = 1;
          state.emergeResistance = 0;
          setPhase('AWAKENING', awakeningDur);
        }
      }

      // Asymmetric lateral weight shift & heavy mechanical banking while balancing between planted spikes
      if (plantedCount > 0) {
        const cx = supX / plantedCount, cz = supZ / plantedCount;
        const pullK = plantedCount < 3 ? 0.16 : 0.06;
        state.pelvisVel.x += ((emergeX + (cx - emergeX) * pullK - state.pelvis.x) * 8 - state.pelvisVel.x * 4) * dt;
        state.pelvisVel.z += ((emergeZ + (cz - emergeZ) * pullK - state.pelvis.z) * 8 - state.pelvisVel.z * 4) * dt;
        state.pelvis.x += state.pelvisVel.x * dt;
        state.pelvis.z += state.pelvisVel.z * dt;
      }

      const bankEnv = state.emergeStage === 'SELF_LIFT' ? Math.sin(state.emergeLiftProg * Math.PI)
        : activeLegRank >= 0 ? 0.55 : 0.25;
      const wantRoll = personality.bankSign * 0.22 * bankEnv * Math.cos(state.age * 1.9);
      const wantPitch = -0.34 * (1 - state.emergeLiftProg) + 0.14 * bankEnv * Math.sin(state.age * 1.6);
      state.rollVel += ((wantRoll - state.roll) * 14 - state.rollVel * 5.0) * dt;
      state.pitchVel += ((wantPitch - state.pitch) * 14 - state.pitchVel * 5.0) * dt;
      state.roll = clamp(state.roll + state.rollVel * dt, -0.38, 0.38);
      state.pitch = clamp(state.pitch + state.pitchVel * dt, -0.52, 0.34);

      updateMuzzleAndAim(dt);
      solveConstrained3LinkIK(dt, 0.46 * (1 - state.emergeLiftProg), anyUnfolding);
      return;
    }

    // 4. AWAKENING — core ignites, weapon pods cycle, brazen horn reverberates across Jakarta
    if (state.phase === 'AWAKENING') {
      const u = clamp(state.phaseTime / Math.max(0.2, awakeningDur), 0, 1);
      state.coreGlow = 0.32 + 0.68 * smooth(clamp(u * 1.35, 0, 1));
      state.podConverge = Math.sin(clamp(u * 1.25, 0, 1) * Math.PI) * 0.45;
      for (let i = 0; i < 3; i++) {
        const legLit = clamp((u - i * 0.14) * 2.4, 0, 1);
        legs[i].conduitPulse = Math.max(legs[i].conduitPulse, Math.sin(legLit * Math.PI) * 0.9);
      }
      if (!state.hornFired && u >= 0.42) {
        state.hornFired = true;
        state.lastHornAge = state.age;
        onHorn?.(state);
      }
      stepLocomotion(dt, 0, 0, state.yaw, 1.0, 0, { lockFeet: true });
      if (u >= 1) {
        state.coreGlow = 1.0;
        state.podConverge = 0;
        pickNextTarget();
        setPhase('ROAMING', state.roamBudget);
      }
    } else if (state.phase === 'ROAMING') {
      state.coreGlow = 1.0;
      state.chargeK = Math.max(0, state.chargeK - dt * 2.2);
      state.podConverge = Math.max(0, state.podConverge - dt * 2.6);
      const dx = state.huntTarget.x - state.pelvis.x;
      const dz = state.huntTarget.z - state.pelvis.z;
      const dist = Math.hypot(dx, dz);
      const dirX = dist > 1 ? dx / dist : Math.sin(state.yaw);
      const dirZ = dist > 1 ? dz / dist : Math.cos(state.yaw);

      // Steer around mega-towers (> stepOverH) and peer Titans (Class III separation)
      const aheadX = state.pelvis.x + dirX * (H * 0.55);
      const aheadZ = state.pelvis.z + dirZ * (H * 0.55);
      const blockers = queryBuildings(aheadX, aheadZ, H * 0.48);
      let steerX = 0, steerZ = 0;
      for (let i = 0; i < blockers.length; i++) {
        const b = blockers[i];
        if (b.y1 - b.y0 <= stepOverH) continue;
        const bx = (b.x0 + b.x1) * 0.5, bz = (b.z0 + b.z1) * 0.5;
        const bRad = Math.hypot(b.x1 - b.x0, b.z1 - b.z0) * 0.5 + stanceR * 0.85;
        const ox = state.pelvis.x - bx, oz = state.pelvis.z - bz;
        const od = Math.hypot(ox, oz) || 1;
        if (od < bRad) {
          const push = (1 - od / bRad) * 1.9;
          steerX += (ox / od) * push;
          steerZ += (oz / od) * push;
        }
      }
      const peers = getPeers();
      const spacing = spec.groupSpacing || H * 1.75;
      for (let p = 0; p < peers.length; p++) {
        const peer = peers[p];
        if (!peer?.pelvis || peer.submerged) continue;
        const ox = state.pelvis.x - peer.pelvis.x, oz = state.pelvis.z - peer.pelvis.z;
        const od = Math.hypot(ox, oz) || 1;
        if (od < spacing) {
          const push = (1 - od / spacing) * 2.2;
          steerX += (ox / od) * push;
          steerZ += (oz / od) * push;
        }
      }

      const sAlpha = Math.min(1, dt / 1.35);
      state.smoothSteerX += (steerX - state.smoothSteerX) * sAlpha;
      state.smoothSteerZ += (steerZ - state.smoothSteerZ) * sAlpha;
      const rawLen = Math.hypot(dirX + state.smoothSteerX, dirZ + state.smoothSteerZ) || 1;
      const rawYaw = Math.atan2((dirX + state.smoothSteerX) / rawLen, (dirZ + state.smoothSteerZ) / rawLen);
      const hErr = wrapAngle(rawYaw - state.headingYaw);
      if (Math.abs(hErr) > 0.05) {
        const maxHStep = maxTurnRate * 0.55 * dt;
        state.headingYaw = wrapAngle(state.headingYaw + clamp(hErr, -maxHStep, maxHStep));
      }
      const moveX = Math.sin(state.headingYaw);
      const moveZ = Math.cos(state.headingYaw);
      const desiredYaw = state.headingYaw;

      // Procedural pace shifts (STALK slow & eerie, STRIDE steady, SURGE fast aggressive pursuit — never fixed!)
      state.paceTimer -= dt;
      if (state.paceTimer <= 0) {
        const rollP = random();
        if (dist > fireRangeMax * 1.15 && rollP < 0.58) {
          state.paceMode = 'SURGE';
          state.paceMul = 1.48 + random() * 0.24;
          state.paceTimer = 3.2 + random() * 3.0;
        } else if (rollP < 0.30) {
          state.paceMode = 'STALK';
          state.paceMul = 0.70 + random() * 0.16;
          state.paceTimer = 2.6 + random() * 2.4;
        } else if (rollP < 0.72) {
          state.paceMode = 'STRIDE';
          state.paceMul = 1.05 + random() * 0.18;
          state.paceTimer = 3.6 + random() * 3.4;
        } else {
          state.paceMode = 'SURGE';
          state.paceMul = 1.42 + random() * 0.24;
          state.paceTimer = 2.8 + random() * 2.6;
        }
      }

      state.hornTimer -= dt;
      if (state.hornTimer <= 0 && state.age - state.lastHornAge >= 16) {
        state.hornTimer = 18 + random() * 14;
        state.lastHornAge = state.age;
        onHorn?.(state);
      }

      if (shouldSuccumb() && state.activeStepLeg < 0) {
        beginDeath();
        stepDying(dt);
        return;
      }
      // Must walk first after emergence — NEVER attack immediately; while on cooldown, keep marching straight!
      const walkedEnough = state.attacksDone > 0 || (state.phaseTime >= minFirstRoam && state.metrics.steps >= 5);
      const inBand = dist <= fireRangeMax && dist >= fireRangeMin * 0.5;
      const readyToScan = (inBand && walkedEnough && state.attackCooldown <= 0) || state.phaseTime >= state.roamBudget;
      if (readyToScan && state.activeStepLeg < 0) {
        const obsDur = (1.6 + random() * 2.4) * personality.patience * Math.sqrt(timeScale);
        state.observeScanAmp = (0.45 + random() * 0.55) * personality.curiosity;
        state.observeScanFreq = (0.85 + random() * 0.75) / timeScale;
        setPhase('OBSERVING', obsDur);
      } else {
        if (dist < Math.max(220, H * 1.1)) pickNextTarget();
        const effWalk = walkSpeed * state.paceMul * (ALIEN_TUNING.walkSpeedMul || 1.0);
        const stance = state.paceMode === 'SURGE' ? 1.08 : 1.0;
        stepLocomotion(dt, moveX * effWalk, moveZ * effWalk, desiredYaw, stance, 0, { pivotTrigger: 0.62 });
      }
    } else if (state.phase === 'OBSERVING') {
      state.chargeK = Math.max(0, state.chargeK - dt * 1.8);
      state.podConverge = Math.max(0, state.podConverge - dt * 2.2);
      const aimYaw = Math.atan2(state.huntTarget.x - state.pelvis.x, state.huntTarget.z - state.pelvis.z);
      // Stay eerily planted while scanning with the 360-deg rotary head (zero nervous pivot shuffle!)
      stepLocomotion(dt, 0, 0, aimYaw, 1.0, 0, { lockFeet: true });

      if (shouldSuccumb() && state.activeStepLeg < 0) {
        beginDeath();
        stepDying(dt);
        return;
      }
      if (state.phaseTime >= state.phaseDur && state.activeStepLeg < 0) {
        const dist = Math.hypot(state.huntTarget.x - state.pelvis.x, state.huntTarget.z - state.pelvis.z);
        const strikeMargin = Math.min(260, Math.max(48, (spec.domeRx || 44) * 1.15));
        let rawAx = state.huntTarget.x, rawAz = state.huntTarget.z;
        if (dist < H * 0.85) {
          rawAx = state.pelvis.x + Math.sin(state.headYaw) * (H * 1.35);
          rawAz = state.pelvis.z + Math.cos(state.headYaw) * (H * 1.35);
        } else if (dist > fireRangeMax * 1.05) {
          const strikeD = H * (1.28 + random() * 0.78);
          rawAx = state.pelvis.x + ((state.huntTarget.x - state.pelvis.x) / dist) * strikeD;
          rawAz = state.pelvis.z + ((state.huntTarget.z - state.pelvis.z) / dist) * strikeD;
        }
        const ca = clampPos(rawAx, rawAz, strikeMargin);
        const ax = ca.x, az = ca.z;
        const aDist = Math.hypot(ax - state.pelvis.x, az - state.pelvis.z);
        const targetOk = aDist >= H * 0.65 && isInside(ax, az) && !isRiftVoid(ax, az);
        // Seeded decision: first encounter attack is high-probability after roaming, later ones depend on personality + peers
        const wantsAttack = state.attackCooldown <= 0 && targetOk && (state.attacksDone === 0 || random() < personality.aggression);
        if (wantsAttack) {
          state.attackPoint.x = ax;
          state.attackPoint.z = az;
          state.attackPoint.y = groundAt(ax, az);
          const cDur = (spec.chargeDur || 2.8) * (0.84 + random() * 0.34);
          if (state.age - state.lastHornAge >= 16 && (state.attacksDone === 0 || random() < 0.55)) {
            state.lastHornAge = state.age;
            state.hornTimer = 18 + random() * 14;
            onHorn?.(state);
          }
          setPhase('CHARGING', cDur);
          onChargeStart?.(state, cDur);
        } else {
          if (dist < Math.max(260, H * 1.3)) pickNextTarget();
          state.roamBudget = (18.0 + random() * 12.0) * timeScale;
          setPhase('ROAMING', state.roamBudget);
        }
      }
    } else if (state.phase === 'CHARGING') {
      const compDur = clamp(spec.compressDur ?? 0.10, 0.08, 0.12);
      const u = clamp(state.phaseTime / Math.max(0.3, state.phaseDur), 0, 1);
      const rem = state.phaseDur - state.phaseTime;
      state.coreCompressK = rem <= compDur ? smooth(clamp(1 - rem / Math.max(0.05, compDur), 0, 1)) : 0;
      state.chargeK = smooth(u) * (1 - 0.35 * state.coreCompressK);
      state.podConverge = smooth(clamp(u * 1.32, 0, 1));
      const prC = state.projectile;
      if (state.coreCompressK > 0.01) {
        const ck = state.coreCompressK;
        const baseR = spec.projectileR || 3.4;
        const adx = state.attackPoint.x - state.muzzle.x;
        const ady = state.attackPoint.y - state.muzzle.y;
        const adz = state.attackPoint.z - state.muzzle.z;
        const alen = Math.max(1e-4, Math.hypot(adx, ady, adz));
        prC.morphPhase = 'COMPRESSION';
        prC.x = state.muzzle.x; prC.y = state.muzzle.y; prC.z = state.muzzle.z;
        prC.dirX = adx / alen; prC.dirY = ady / alen; prC.dirZ = adz / alen;
        prC.baseRadius = baseR;
        // Phase 1 (COMPRESSION, 80-120 ms): dense pinch right at the muzzle before snap release.
        prC.radius = baseR * (1.18 - 0.72 * ck);
        prC.stretch = 1.0 - 0.18 * ck;
        prC.transScale = 1.0 + 0.10 * ck;
        prC.taper = 0.0;
        prC.wakeLen = 0;
        prC.wakeEnv = 0.48 * ck;
      } else if (!prC.active && prC.morphPhase === 'COMPRESSION') {
        prC.morphPhase = 'IDLE';
        prC.wakeEnv = 0;
      }
      crouchRatio = 0.72 * smooth(u);
      const aimYaw = Math.atan2(state.attackPoint.x - state.pelvis.x, state.attackPoint.z - state.pelvis.z);
      if (u > 0.5) {
        const vib = (u - 0.5) * 2.0 * timeScale;
        state.pelvisVel.x += Math.sin(state.age * 37) * vib * 0.6;
        state.pelvisVel.z += Math.cos(state.age * 33) * vib * 0.6;
      }
      stepLocomotion(dt, 0, 0, aimYaw, 1.04, -H * 0.048 * smooth(u), { lockFeet: true });
      for (let i = 0; i < 3; i++) legs[i].conduitPulse = Math.max(legs[i].conduitPulse, smooth(u));

      if (state.phaseTime >= state.phaseDur) {
        // Sudden 5-phase Velocity-Driven Singularity Morph:
        // COMPRESSION (80-120 ms) -> RELEASE (30-50 ms) -> TRANSIT (100-250 ms) -> CONTACT (50-80 ms) -> FORMATION (150-300 ms).
        state.coreCompressK = 0;
        state.attackPoint.y = groundAt(state.attackPoint.x, state.attackPoint.z);
        const mx = state.muzzle.x, my = state.muzzle.y, mz = state.muzzle.z;
        const dx = state.attackPoint.x - mx, dy = state.attackPoint.y - my, dz = state.attackPoint.z - mz;
        const dist3 = Math.max(20, Math.hypot(dx, dy, dz));
        const dirX = dx / dist3, dirY = dy / dist3, dirZ = dz / dist3;
        const pSpd = Math.max(1200, spec.projectileSpeed || 2400);
        const releaseDur = clamp(spec.releaseDur ?? 0.040, 0.03, 0.05);
        const transitDur = clamp(dist3 / pSpd, 0.10, 0.25);
        const flightDur = releaseDur + transitDur;
        const baseR = spec.projectileR || 3.4;
        const pr = state.projectile;
        pr.active = true;
        pr.id = (state.id || 0) * 10000 + localProjSeq++;
        pr.morphPhase = 'RELEASE';
        pr.x = mx; pr.y = my; pr.z = mz;
        pr.startX = mx; pr.startY = my; pr.startZ = mz;
        pr.prevX = mx; pr.prevY = my; pr.prevZ = mz;
        pr.dirX = dirX; pr.dirY = dirY; pr.dirZ = dirZ;
        pr.dist3 = dist3;
        const nominalSpd = (dist3 * 0.90) / transitDur;
        pr.vx = dirX * nominalSpd;
        pr.vy = dirY * nominalSpd;
        pr.vz = dirZ * nominalSpd;
        pr.grav = 0;
        pr.baseRadius = baseR;
        pr.radius = baseR * 0.54;
        pr.age = 0;
        pr.releaseDur = releaseDur;
        pr.transitDur = transitDur;
        pr.flightDur = flightDur;
        pr.tx = state.attackPoint.x;
        pr.ty = state.attackPoint.y;
        pr.tz = state.attackPoint.z;
        pr.stretch = 1.45;
        pr.transScale = 0.74;
        pr.taper = 0.52;
        pr.wakeLen = Math.max(baseR * 2.8, Math.min(48, dist3 * 0.08));
        pr.wakeEnv = 1.0;
        pr.wakeFadeAge = 0;
        state.metrics.projectilesFired++;

        const hLen = Math.max(1, Math.hypot(dx, dz));
        const rdx = dx / hLen, rdz = dz / hLen;
        const recoil = 7.5 * Math.sqrt(scaleK);
        state.pelvisVel.x -= rdx * recoil;
        state.pelvisVel.z -= rdz * recoil;
        state.pelvisVel.y += 3.2 * Math.sqrt(scaleK);
        state.pitchVel -= 1.25;
        state.headPitchVel += 1.15;
        state.metrics.recoilPeak = Math.max(state.metrics.recoilPeak, recoil);

        state.riftOpened = false;
        const contactDur = clamp(spec.contactDur ?? 0.065, 0.05, 0.08);
        const formDur = clamp(spec.formDur ?? 0.24, 0.15, 0.30);
        state.dischargeHoldDur = flightDur + contactDur + formDur + (spec.riftDur || 8.6) * (0.82 + random() * 0.36);
        setPhase('SINGULARITY_DISCHARGE', state.dischargeHoldDur);
        onProjectileLaunch?.(state, pr);
      }
    } else if (state.phase === 'SINGULARITY_DISCHARGE') {
      const pr = state.projectile;
      if (pr.active) {
        // Swept segment integration across RELEASE (30-50 ms) and TRANSIT (100-250 ms) so fast shots never tunnel.
        pr.prevX = pr.x; pr.prevY = pr.y; pr.prevZ = pr.z;
        const relDur = Math.max(0.03, pr.releaseDur || 0.04);
        const trDur = Math.max(0.10, pr.transitDur || Math.max(0.10, pr.flightDur - relDur));
        const nextAge = pr.age + dt;
        const dist3 = Math.max(1, pr.dist3 || Math.hypot(pr.tx - pr.startX, pr.ty - pr.startY, pr.tz - pr.startZ));
        const baseR = pr.baseRadius || pr.radius || 3.4;
        const alongAt = t => {
          if (t < relDur) {
            const ru = clamp(t / relDur, 0, 1);
            return 0.10 * dist3 * ru * ru;
          }
          const tu = clamp((t - relDur) / trDur, 0, 1);
          return dist3 * (0.10 + 0.90 * tu);
        };
        const segSteps = 4;
        let hit = false, hx = pr.tx, hy = pr.ty, hz = pr.tz;
        for (let ss = 1; ss <= segSteps; ss++) {
          const frac = ss / segSteps;
          const ts = pr.age + dt * frac;
          const sDist = alongAt(ts);
          const sx = pr.startX + pr.dirX * sDist;
          const sy = pr.startY + pr.dirY * sDist;
          const sz = pr.startZ + pr.dirZ * sDist;
          const gAt = groundAt(sx, sz);
          if ((ts >= relDur && sy <= gAt + baseR * 0.45) || ts >= pr.flightDur) {
            hit = true;
            hx = sx; hy = gAt; hz = sz;
            break;
          }
        }
        pr.age = nextAge;
        if (hit) {
          pr.active = false;
          pr.morphPhase = 'CONTACT';
          pr.x = hx; pr.y = hy; pr.z = hz;
          pr.wakeFadeAge = 0;
          pr.wakeFadeDur = 0.16;
          pr.wakeEnv = 1.0;
          pr.wakeLen = Math.min(pr.wakeLen || Math.min(180, dist3 * 0.4), 280);
          state.attackPoint.x = hx;
          state.attackPoint.y = hy;
          state.attackPoint.z = hz;
          state.riftOpened = true;
          visitedRifts.push({ x: hx, z: hz });
          const handoff = {
            baseR,
            dirX: pr.dirX, dirY: pr.dirY, dirZ: pr.dirZ,
            speed: Math.hypot(pr.vx, pr.vy, pr.vz),
            contactDur: clamp(spec.contactDur ?? 0.065, 0.05, 0.08),
            formDur: clamp(spec.formDur ?? 0.24, 0.15, 0.30),
          };
          state.activeRiftId = onProjectileImpact?.(state, hx, hy, hz, handoff) ?? null;
        } else {
          const sNow = alongAt(nextAge);
          pr.x = pr.startX + pr.dirX * sNow;
          pr.y = pr.startY + pr.dirY * sNow;
          pr.z = pr.startZ + pr.dirZ * sNow;
          const instSpd = Math.hypot(pr.x - pr.prevX, pr.y - pr.prevY, pr.z - pr.prevZ) / Math.max(1e-4, dt);
          if (nextAge < relDur) {
            // Phase 2 (RELEASE, 30-50 ms): aggressive axial snap-elongation tearing away from muzzle.
            const ru = clamp(nextAge / relDur, 0, 1);
            const snap = 1 - (1 - ru) * (1 - ru);
            pr.morphPhase = 'RELEASE';
            pr.radius = baseR * (0.54 + 0.54 * ru);
            pr.stretch = 1.45 + 3.25 * snap;
            pr.transScale = 0.74 - 0.32 * snap;
            pr.taper = 0.52 + 0.32 * snap;
            pr.wakeLen = Math.max(baseR * 3.8, sNow + baseR * 2.2);
            pr.wakeEnv = 1.0;
          } else {
            // Phase 3 (TRANSIT, 100-250 ms): elongated asymmetric teardrop driven by actual speed + swept warp wake.
            const tu = clamp((nextAge - relDur) / trDur, 0, 1);
            const spdK = clamp(instSpd / 2200, 0.75, 1.60);
            pr.morphPhase = 'TRANSIT';
            pr.vx = pr.dirX * instSpd;
            pr.vy = pr.dirY * instSpd;
            pr.vz = pr.dirZ * instSpd;
            pr.radius = baseR * (1.06 + 0.16 * tu);
            pr.stretch = clamp(2.95 + 1.20 * spdK * (1 - 0.18 * tu), 2.8, 4.7);
            pr.transScale = clamp(1 / Math.sqrt(pr.stretch * 0.68), 0.44, 0.68);
            pr.taper = 0.78 + 0.08 * (1 - tu);
            pr.wakeLen = clamp(Math.min(sNow, instSpd * 0.13), baseR * 5.0, 290);
            pr.wakeEnv = 1.0;
          }
        }
      } else if (pr.wakeEnv > 0.001) {
        // Post-impact: swept spatial distortion wake snaps shut into the forming dome over ~160 ms.
        pr.wakeFadeAge += dt;
        const fw = clamp(1 - pr.wakeFadeAge / Math.max(0.06, pr.wakeFadeDur || 0.16), 0, 1);
        pr.wakeEnv = fw * fw;
        pr.wakeLen *= Math.exp(-dt * 8.0);
        if (fw <= 0) pr.morphPhase = 'IDLE';
      }

      state.chargeK = pr.active ? Math.max(0.42, state.chargeK - dt * 0.5) : Math.max(0.12, state.chargeK - dt * 0.8);
      state.coreCompressK = 0;
      state.podConverge = pr.active ? 0.85 : Math.max(0.15, state.podConverge - dt * 0.9);
      crouchRatio = pr.active ? 0.48 : 0.24;
      const aimYaw = Math.atan2(state.attackPoint.x - state.pelvis.x, state.attackPoint.z - state.pelvis.z);
      stepLocomotion(dt, 0, 0, aimYaw, 1.04, (pr.active ? -H * 0.032 : -H * 0.016), { lockFeet: true });

      if (state.phaseTime >= state.dischargeHoldDur) {
        pr.active = false;
        onRiftCollapse?.(state, state.activeRiftId);
        state.activeRiftId = null;
        state.attacksDone++;
        const recDur = (spec.collapseDur || 1.5) + (1.4 + random() * 1.8) * timeScale;
        setPhase('RECOVERY', recDur);
      }
    } else if (state.phase === 'RECOVERY') {
      state.projectile.active = false;
      state.projectile.wakeEnv = 0;
      state.projectile.morphPhase = 'IDLE';
      state.chargeK = Math.max(0, state.chargeK - dt * 1.4);
      state.coreCompressK = 0;
      state.podConverge = Math.max(0, state.podConverge - dt * 1.6);
      stepLocomotion(dt, 0, 0, state.yaw, 1.0, 0, { lockFeet: true });

      if (state.phaseTime >= state.phaseDur) {
        if (shouldSuccumb()) {
          beginDeath();
          stepDying(dt);
          return;
        }
        state.attackCooldown = personality.cooldownMin + random() * (personality.cooldownMax - personality.cooldownMin);
        state.roamBudget = (18.0 + random() * 12.0) * timeScale;
        const curD = Math.hypot(state.huntTarget.x - state.pelvis.x, state.huntTarget.z - state.pelvis.z);
        if (curD < Math.max(260, H * 1.3)) pickNextTarget();
        setPhase('ROAMING', state.roamBudget);
      }
    }

    updateMuzzleAndAim(dt);
    solveConstrained3LinkIK(dt, crouchRatio, false);
  }

  return { state, step, pickNextTarget, resolveFootSpot, computeSwingApex };
}
