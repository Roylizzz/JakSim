import { ALIEN_PROFILES, ALIEN_PROFILE_DEFAULTS, recomputeAlienDerived } from './alien-profiles.js';

// Authoritative live Alien Incursion tuning & isolated debug-layer store.
// Consumed directly by GRADE lensing/suction-blur shaders, crater-shader/collapse-view
// bounded deformation cages, gravity-well attraction responders, 3-foot stride smoke,
// subterranean emergence, and the /dev (?dev) customization panel.

export const ALIEN_ARCHETYPES = Object.freeze(['colossus', 'titan', 'incursion']);

export const ALIEN_TUNING_DEFAULTS = Object.freeze({
  // 7 Independent Debug Layer Toggles (Section 7 isolation contract)
  dbgAttraction: 1,
  dbgMeshDeform: 1,
  dbgLensing: 1,
  dbgSuctionBlur: 1,
  dbgFluid: 1,
  dbgEmissive: 1,
  dbgClip: 1,

  // Screen-Space Gravitational Lensing (fold-free animated straight-inward UV warp across entire rift life)
  lensStrength: 1.26,
  lensRadiusMul: 4.30,
  lensMaxRatio: 0.70,
  domeSoftness: 0.25,

  // Localized Directional Suction Blur (creamy sub-Nyquist straight-inward blur active throughout entire rift life)
  blurStrength: 0.33,
  blurMaxPx: 72,
  blurRadiusMul: 4.8,
  blurSwirlMix: 0.15,
  blurDispPx: 1.15,

  // Physical Bending, Tidal Spaghettification & Fast Spiraling Suction
  maxBendMul: 1.0,
  tidalStrength: 1.25,
  pullGMul: 6.0,
  activeSwirl: 0.82,
  collapseVacuumMul: 9.5,
  maxInfallSpeed: 390,

  // 5-Phase Sequential Closure: TERMINAL_INFALL -> snappy RAPID_PINCH_OFF shrink -> Violent Compact VOLUMETRIC_REBOUND
  terminalDur: 0.24,
  terminalPullMul: 6.2,
  terminalBlurMul: 2.10,
  reboundStrength: 4.40,
  reboundDur: 0.48,
  reboundRadiusMul: 3.2,
  reboundFrontSpeed: 3.5,
  reboundFrontSpan: 2,
  reboundScour: 0.18,
  reboundHollow: 1,
  reboundDivRelax: 0.16,
  reboundBuoyancy: 0.06,
  reboundOpacity: 0.4,
  relaxLife: 40.0,
  reboundWhitenTau: 2.2,
  reboundWindDrift: 0.85,
  reboundWindShear: 1.25,
  reboundFadeErosion: 0.56,
  reboundOpticPulse: 0.98,

  // Locomotion, Tripod Death & 3-Foot Stride Smoke
  walkSpeedMul: 2.55,
  footSmokeEnabled: 1,
  footSmokeAll3: 1,
  footSmokeGain: 0.92,
  footSmokeRadius: 0.92,
  footSmokeLife: 0.95,
  footSmokeLobes: 0.38,
  deathSmokeGain: 0.82,
  deathSmokeRadius: 1.05,
  deathSmokeJetSpeed: 1.85,
  deathSmokeOpacity: 0.38,
  deathSmokeLife: 44.0,
  deathAshBlend: 0.72,
  strideOpacity: 0.44,
  smokeVorticity: 1.28,

  // Subterranean Emergence & Fracture Lattice
  heaveScale: 1.0,
  legDeploySpeed: 1.0,
  bondYieldMul: 1.0,
  mpmEnabled: 1,

  // Optical Balance (Crimson Emissive & Translucent Volumetric Streams)
  ringGlowMul: 1.05,
  nightLightMul: 0.68,
  fluidExtMul: 0.66,
});

const GLOBAL_BOUNDS = Object.freeze({
  dbgAttraction: [0, 1, true],
  dbgMeshDeform: [0, 1, true],
  dbgLensing: [0, 1, true],
  dbgSuctionBlur: [0, 1, true],
  dbgFluid: [0, 1, true],
  dbgEmissive: [0, 1, true],
  dbgClip: [0, 1, true],

  lensStrength: [0, 2.5, false],
  lensRadiusMul: [1.5, 12.0, false],
  lensMaxRatio: [0.15, 0.76, false],
  domeSoftness: [0.15, 2.5, false],

  blurStrength: [0, 2.0, false],
  blurMaxPx: [4, 72, false],
  blurRadiusMul: [1.4, 8.0, false],
  blurSwirlMix: [0, 0.75, false],
  blurDispPx: [0, 3.5, false],

  maxBendMul: [0, 2.0, false],
  tidalStrength: [0, 2.5, false],
  pullGMul: [0.2, 6.0, false],
  activeSwirl: [0, 0.85, false],
  collapseVacuumMul: [1.0, 14.0, false],
  maxInfallSpeed: [60, 650, false],

  terminalDur: [0.10, 1.8, false],
  terminalPullMul: [1.0, 10.0, false],
  terminalBlurMul: [1.0, 3.5, false],
  reboundStrength: [0, 6.0, false],
  reboundDur: [0.15, 2.2, false],
  reboundRadiusMul: [2.0, 14.0, false],
  reboundFrontSpeed: [0.4, 3.5, false],
  reboundFrontSpan: [1.5, 12.0, false],
  reboundScour: [0, 2.0, false],
  reboundHollow: [0, 1.0, false],
  reboundDivRelax: [0, 0.96, false],
  reboundBuoyancy: [0, 2.5, false],
  reboundOpacity: [0.08, 1.2, false],
  relaxLife: [6.0, 120.0, false],
  reboundWhitenTau: [0.6, 18.0, false],
  reboundWindDrift: [0.2, 4.0, false],
  reboundWindShear: [0, 2.5, false],
  reboundFadeErosion: [0, 1.0, false],
  reboundOpticPulse: [0, 1.8, false],

  walkSpeedMul: [0.4, 3.2, false],
  footSmokeEnabled: [0, 1, true],
  footSmokeAll3: [0, 1, true],
  footSmokeGain: [0, 3.0, false],
  footSmokeRadius: [0.4, 2.5, false],
  footSmokeLife: [0.3, 3.0, false],
  footSmokeLobes: [0, 0.8, false],
  deathSmokeGain: [0, 3.0, false],
  deathSmokeRadius: [0.5, 3.0, false],
  deathSmokeJetSpeed: [0.4, 3.0, false],
  deathSmokeOpacity: [0.1, 1.2, false],
  deathSmokeLife: [10.0, 120.0, false],
  deathAshBlend: [0, 1.0, false],
  strideOpacity: [0.1, 1.2, false],
  smokeVorticity: [0, 4.0, false],

  heaveScale: [0.2, 2.5, false],
  legDeploySpeed: [0.4, 2.5, false],
  bondYieldMul: [0.3, 2.5, false],
  mpmEnabled: [0, 1, true],

  ringGlowMul: [0, 2.0, false],
  nightLightMul: [0, 2.0, false],
  fluidExtMul: [0, 1.5, false],
});

const PROFILE_BOUNDS = Object.freeze({
  tripodHeight: [80, 750],
  footPadR: [5, 50],
  crushH: [20, 300],
  domeRx: [14, 180],
  domeRy: [10, 140],
  reach: [120, 1200],
  crater: [16, 200],
  depth: [4, 70],
  pullG: [60, 480],
  power: [0.3, 3.0],
  chargeDur: [0.4, 6.0],
  formDur: [0.2, 2.5],
  riftDur: [2.0, 24.0],
  collapseDur: [0.08, 3.0],
  arrivalDur: [0.8, 8.0],
});

export const ALIEN_TUNING = { ...ALIEN_TUNING_DEFAULTS };

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function alienTuningValue(scopeKey, key) {
  if (scopeKey === 'global') {
    if (!(key in ALIEN_TUNING_DEFAULTS)) return [undefined, undefined];
    return [ALIEN_TUNING[key], ALIEN_TUNING_DEFAULTS[key]];
  }
  const live = ALIEN_PROFILES[scopeKey];
  const def = ALIEN_PROFILE_DEFAULTS[scopeKey];
  if (!live || !def || !(key in PROFILE_BOUNDS)) return [undefined, undefined];
  return [live[key], def[key]];
}

export function setAlienTuning(scopeKey, key, rawValue) {
  if (scopeKey === 'global') {
    const spec = GLOBAL_BOUNDS[key];
    if (!spec) return false;
    const [lo, hi, isToggle] = spec;
    const n = typeof rawValue === 'boolean' ? (rawValue ? 1 : 0) : Number(rawValue);
    if (!Number.isFinite(n)) return false;
    ALIEN_TUNING[key] = isToggle ? (n >= 0.5 ? 1 : 0) : clamp(n, lo, hi);
    return true;
  }
  const live = ALIEN_PROFILES[scopeKey];
  const bounds = PROFILE_BOUNDS[key];
  if (!live || !bounds) return false;
  const n = Number(rawValue);
  if (!Number.isFinite(n)) return false;
  live[key] = clamp(n, bounds[0], bounds[1]);
  if (key === 'domeRx') live.horizonR = live.domeRx;
  if (key === 'tripodHeight') {
    recomputeAlienDerived(live);
    live.subtitle = live.tripodCount > 1
      ? `${live.tripodCount}× ${Math.round(live.tripodHeight)} m`
      : `${Math.round(live.tripodHeight)} m`;
  }
  return true;
}

export function alienTuningDiff() {
  const out = {};
  const gDiff = {};
  for (const k of Object.keys(ALIEN_TUNING_DEFAULTS)) {
    if (ALIEN_TUNING[k] !== ALIEN_TUNING_DEFAULTS[k]) gDiff[k] = ALIEN_TUNING[k];
  }
  if (Object.keys(gDiff).length) out.global = gDiff;
  for (const kind of ALIEN_ARCHETYPES) {
    const live = ALIEN_PROFILES[kind], def = ALIEN_PROFILE_DEFAULTS[kind];
    const pDiff = {};
    for (const k of Object.keys(PROFILE_BOUNDS)) {
      if (live[k] !== def[k]) pDiff[k] = live[k];
    }
    if (Object.keys(pDiff).length) out[kind] = pDiff;
  }
  return out;
}

export function applyAlienTuning(payload) {
  let applied = 0;
  const refused = [];
  if (!payload || typeof payload !== 'object') return { applied, refused };
  for (const [scopeKey, entries] of Object.entries(payload)) {
    if (!entries || typeof entries !== 'object') {
      // Allow flat global map as convenience
      if (scopeKey in GLOBAL_BOUNDS) {
        if (setAlienTuning('global', scopeKey, entries)) applied++;
        else refused.push(scopeKey);
      } else {
        refused.push(scopeKey);
      }
      continue;
    }
    if (scopeKey !== 'global' && !ALIEN_PROFILES[scopeKey]) {
      refused.push(scopeKey);
      continue;
    }
    for (const [k, v] of Object.entries(entries)) {
      if (setAlienTuning(scopeKey, k, v)) applied++;
      else refused.push(`${scopeKey}.${k}`);
    }
  }
  return { applied, refused };
}

export function resetAlienTuning(scopeKey = null) {
  if (!scopeKey || scopeKey === 'global') {
    Object.assign(ALIEN_TUNING, ALIEN_TUNING_DEFAULTS);
  }
  if (!scopeKey || ALIEN_PROFILES[scopeKey]) {
    const list = scopeKey ? [scopeKey] : ALIEN_ARCHETYPES;
    for (const kind of list) {
      Object.assign(ALIEN_PROFILES[kind], ALIEN_PROFILE_DEFAULTS[kind]);
    }
  }
}

export function isolateAlienDebugLayers(mask = {}) {
  const keys = ['dbgAttraction', 'dbgMeshDeform', 'dbgLensing', 'dbgSuctionBlur', 'dbgFluid', 'dbgEmissive', 'dbgClip'];
  for (const k of keys) {
    if (k in mask) ALIEN_TUNING[k] = mask[k] ? 1 : 0;
  }
}

/**
 * Shared phase-dependent gravitational suction kinematics:
 *  - Active singularity (!collapsing): fast inward pull + visible orbital swirl (activeSwirl).
 *  - Shrinking/collapsing singularity (collapsing || collapsePinch > 0.05): swirl snaps to 0,
 *    radial vacuum multiplies by collapseVacuumMul, tangential velocity damps violently, and
 *    vertical lift locks straight onto the closing core so ZERO objects remain floating!
 */
export function evalGravityKinematics(px, py, pz, vx, vy, vz, w, massK = 1, dt = 1 / 60, out = {}) {
  const rx = w.x - px, rz = w.z - pz;
  const dH = Math.hypot(rx, rz);
  const Rx = Math.max(1.5, w.Rx || w.horizonR || 10);
  const Ry = Math.max(1.5, w.Ry || Rx * 0.76);
  const baseY = w.baseY ?? w.groundY ?? w.y ?? 0;
  const collapsing = !!(w.collapsing || (w.collapsePinch || 0) > 0.05);
  const terminalK = collapsing ? 1.0 : clamp(w.terminalK || 0, 0, 1);
  const terminal = !collapsing && terminalK > 0.02;
  const pinch = collapsing ? Math.max(0.35, w.collapsePinch || 0.65) : 0;
  const invD = 1 / Math.max(1.0, dH);
  const ux = rx * invD, uz = rz * invD;
  const sw = w.spinSign ?? 1;
  const tx = -uz * sw, tz = ux * sw;
  const fullRx = Math.max(Rx, w.targetRx || Rx);
  const coreR = Math.max(6, w.coreR || ((collapsing || terminal) ? fullRx * 1.65 : Rx * 1.55));
  const effStr = collapsing ? Math.max(0.95, w.strength) : (terminal ? Math.max(1.0, w.strength) : w.strength);
  const termMul = terminal ? (1 + (ALIEN_TUNING.terminalPullMul - 1) * terminalK) : 1;
  const vacMul = collapsing
    ? Math.max(ALIEN_TUNING.terminalPullMul, 1 + (ALIEN_TUNING.collapseVacuumMul - 1) * Math.min(1, 0.60 + pinch * 0.75))
    : termMul;
  const aIn = (w.pullG || 185) * ALIEN_TUNING.pullGMul * effStr * massK * vacMul / (1 + (dH / Math.max(12, coreR * 1.85)) ** 0.82);
  // Spiraling inward suction with centrifugal cap: even at high activeSwirl (e.g. 0.82),
  // vTang^2 / dH stays strictly <= 0.48 * aIn so objects carve a dramatic fast vortex spiral
  // straight into the event horizon without ever stalling in orbit or flinging outward.
  const rimTaper = Math.min(1, Math.max(0.10, (dH - Rx * 0.92) / Math.max(8, Rx * 0.82)));
  const swirlRatio = collapsing ? 0 : ALIEN_TUNING.activeSwirl * rimTaper * (1 - 0.92 * terminalK);
  const maxSpd = ALIEN_TUNING.maxInfallSpeed * (collapsing ? 1.65 : (1 + 0.55 * terminalK));
  const vTangMax = swirlRatio > 0.01
    ? Math.min(maxSpd * 0.62, Math.sqrt(aIn * Math.max(8, dH) * 0.48) * Math.min(1, swirlRatio / 0.55))
    : 0;
  const vTang = vx * tx + vz * tz;
  let aSwirl = (vTang < vTangMax) ? aIn * swirlRatio * clamp(1 - Math.max(0, vTang) / Math.max(12, vTangMax * 1.15), 0.15, 1) : 0;
  if (swirlRatio <= 0.01) aSwirl = 0;

  let dampTx = 0, dampTz = 0;
  if (dt > 0) {
    if (collapsing || terminal || ALIEN_TUNING.activeSwirl <= 0.01) {
      const activeDamp = 4.6 * Math.max(0, 1 - ALIEN_TUNING.activeSwirl * 2.2);
      const dampRate = collapsing ? 13.0 : (terminal ? Math.max(activeDamp, 10.0 * terminalK) : activeDamp);
      if (dampRate > 0.01) {
        const kill = Math.min(1, dt * dampRate) / dt;
        dampTx = -tx * vTang * kill;
        dampTz = -tz * vTang * kill;
      }
    } else if (vTang > vTangMax) {
      const excess = vTang - vTangMax;
      const kill = Math.min(1, dt * 6.5) / dt;
      dampTx = -tx * excess * kill;
      dampTz = -tz * excess * kill;
    } else if (vTang < 0) {
      const kill = Math.min(1, dt * 4.5) / dt;
      dampTx = -tx * vTang * kill;
      dampTz = -tz * vTang * kill;
    }
  }

  const targetY = baseY + (collapsing ? Math.max(1.0, Ry * 0.24) : Math.max(2.6, Ry * 0.36));
  const dy = targetY - py;
  const aVert = (collapsing || terminal)
    ? (dy * (collapsing ? 10.5 : 7.8) * Math.max(1, vacMul * 0.50) - vy * (collapsing ? 2.6 : 1.9))
    : ((dy * 6.5 + 24.0 * effStr * massK * Math.max(0, 1 - dH / Math.max(30, w.pullRadius || 180))) * Math.min(1.85, (w.pullRadius || 200) / Math.max(14, dH)));

  out.ax = ux * aIn + tx * aSwirl + dampTx;
  out.ay = aVert;
  out.az = uz * aIn + tz * aSwirl + dampTz;
  out.ux = ux;
  out.uz = uz;
  out.dH = dH;
  out.terminal = terminal;
  out.collapsing = collapsing;
  out.maxSpeed = maxSpd;
  // True horizon crossing only: never force-delete stragglers outside the shrinking aperture (survivors fall as debris!).
  const horizonHit = w.strength > 0.05 && dH < Math.max(Rx * 0.96, 4.0) && py <= baseY + Ry * 1.06;
  out.collapseSwallow = horizonHit;
  return out;
}
