import { MAX_SOURCES } from './meteor-volume.js';
import { ALIEN_TUNING } from './alien-tuning.js';
import { rng } from './random.js';

const clamp01 = v => Math.max(0, Math.min(1, v));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// Reference dome the original sink constants were tuned on (13.5 m horizon).
export const SINK_REF_RX = 13.5;
export const SINK_REF_DROP = 18;
/**
 * Dirichlet pressure drop held inside the void. The inflow speed a fixed drop
 * buys falls as drop / Rx, so the drop grows as Rx^1.5 to keep the inflow
 * Froude-similar (v ~ sqrt(g R)) across archetypes.
 */
export const sinkPressureDrop = (Rx, pull) => SINK_REF_DROP * Math.max(0, pull) * Math.pow(Math.max(.5, Rx) / SINK_REF_RX, 1.5);

/**
 * Dedicated Alien inward volumetric fluid domain plan for meteor-field.js.
 * Zero buoyancy plume, zero outward blast sweep, high vorticity confinement
 * for stretched inward-converging spiral dust, dark smoke, and crimson plasma streams.
 * The box holds the whole vortex: the outermost entrainment stream (ringR * 1.7
 * plus its radius) and the swirl e-fold (3.6 Rx); cells coarsen past 248 m.
 */
export function alienVolumePlan(rift, wind = { x: 0, z: 0 }) {
  const spec = rift.spec || {};
  const targetRx = rift.targetRx || spec.domeRx || 13.5;
  const targetRy = rift.targetRy || spec.domeRy || targetRx * 0.58;
  const ringR = Math.max(targetRx * 1.85, rift.targetRingR || targetRx * 2.28);
  const outerSrc = ringR * 1.7 + Math.max(7.5, targetRx * 0.78);
  // Compact high-resolution domain (~449x113 m Colossus ~4.7x3.5 m/voxel, 740x176 m Titan ~7.7x5.5 m/voxel):
  // enough vertical headroom for Phase 3 radial+upward hollow decompression and Phase 4 rolling gravity-current walls.
  const L = clamp(Math.max(targetRx * 10.2, outerSrc * 2.02), 260, 740);
  const H = clamp(targetRy * 2.8 + 40, 96, 176);
  const floor = -Math.max(4, (spec.depth || 8) * 0.9);
  const life = (spec.formDur || 1.35) + (spec.riftDur || 7.4) + (spec.collapseDur || 1.45) + 4.5;
  return {
    alien: true,
    nuclear: false,
    cx: rift.x,
    cz: rift.z,
    L,
    H,
    floor,
    life,
    hx: 1,
    hz: 0,
    skew: 0,
    seed: (rift.seed ?? 1) >>> 0,
    energy: { travel: 1.8 },
    windX: wind.x || 0,
    windZ: wind.z || 0,
    C: {
      settleFine: 0.14,
      settleCoarse: 0.55,
      buoyancy: 0.0,
      load: 0.42,
      vorticity: 1.75,
      cool: 2.8,
      deposit: 0.65,
      frontLift: 12,
      spread: 0.45,
    },
  };
}

const NO_RINGS = Object.freeze({ ambient: 0.08, front: null, landing: null, curtain: null });
/**
 * Alien volumetric fluid never emits outward blast fronts, ejecta curtains, or landing rings.
 */
export function alienRingsAt() {
  return NO_RINGS;
}

/**
 * Propagating post-pinch-off decompression blast / gravity-current wall-jet front.
 * Strictly invoked AFTER pinch-off (rebound event active). Decelerates via exponential
 * drag r(t) = r0 + (rMax - r0) * (1 - exp(-t / tau)) over ~4.5-6.5 s with 1/r^1.3
 * mass-conservation thinning so smoke blasts widely across the district instead of stalling.
 */
export function alienReboundFront(rb, rbAge) {
  if (!rb || !(rbAge >= 0)) return { active: false, rFront: 0, frontW: 1, headH: 1, vFront: 0, rMax: 0, thinK: 0, tailEnv: 0 };
  const refRx = Math.max(12, rb.refRx || 36);
  const str = clamp(rb.strength ?? ALIEN_TUNING.reboundStrength ?? 4.4, 0, 6.0);
  const radMul = clamp(rb.radiusMul ?? ALIEN_TUNING.reboundRadiusMul ?? 3.2, 2.0, 14.0);
  const frontSpd = clamp(ALIEN_TUNING.reboundFrontSpeed ?? 3.5, 0.4, 3.5);
  const frontSpan = clamp(ALIEN_TUNING.reboundFrontSpan ?? 2, 1.5, 12.0);
  const froudeK = Math.pow(refRx / SINK_REF_RX, 0.38);
  const r0 = refRx * 0.24;
  const rMax = Math.min(325, refRx * Math.max(3.1, radMul * 0.88));
  const tau = Math.max(0.32, (frontSpan / 3.4) * (0.72 + 0.14 * Math.min(1.8, froudeK)));
  const blastSpan = Math.max(1.0, frontSpan);
  const e = Math.exp(-rbAge / tau);
  const rFront = r0 + (rMax - r0) * (1 - e);
  const vRaw = ((rMax - r0) / tau) * e * frontSpd;
  const vFront = Math.min(420, vRaw * (0.78 + 0.42 * Math.sqrt(Math.max(0.1, str))));
  const frontW = Math.max(14, refRx * (0.34 + 0.48 * (1 - e)));
  const headH = clamp(refRx * (0.22 + 0.34 * (1 - e)), 14, 68);
  const thinK = 1 / (1 + Math.pow(rFront / refRx, 1.35));
  const tailEnv = clamp01(1 - rbAge / blastSpan);
  const active = rbAge < blastSpan && vFront > 7.5 && str > 0.01;
  return { active, rFront, frontW, headH, vFront: active ? vFront : 0, rMax, thinK, tailEnv };
}

/**
 * Populate up to MAX_SOURCES (8) deterministic perimeter entrainment & inner plasma-filament
 * injectors swirling strictly INWARD toward the ground-anchored singularity dome.
 */
export function alienSourcesAt(plan, age, out, riftState) {
  if (!riftState || riftState.terminal || riftState.collapsing || !(riftState.strength > 0.02) || !(riftState.Rx > 0.4)) return 0;
  const str = clamp01(riftState.strength);
  const outerGain = str;
  const Rx = Math.max(2.0, riftState.Rx);
  const Ry = Math.max(1.5, riftState.Ry);
  const ringR = Math.max(Rx * 1.85, riftState.ringOuterR || Rx * 2.2);
  const spin = riftState.spinSign >= 0 ? 1 : -1;
  // Stream speeds follow the same Froude scaling as the sink drop.
  const vK = Math.sqrt(Math.max(1, Rx / SINK_REF_RX));
  const rand = rng(plan.seed ^ 0x71a3);
  let n = 0;

  // 5 outer street-level & sheared-facade billowing concrete/ash clouds pouring straight inward.
  // Opening burst (age < 1.8 s) injects lush death-smoke-grade pulverized dust right around the tearing crater rim.
  const openEnv = smooth(0, 0.08, age) * (1 - smooth(0.95, 1.85, age));
  const nOuter = Math.min(5, MAX_SOURCES);
  for (let i = 0; i < nOuter && outerGain > 0.02; i++) {
    const baseA = (i / nOuter) * Math.PI * 2 + rand() * 0.55;
    // Slow organic drift when activeSwirl == 0 (straight-inward streams, zero merry-go-round orbiting!)
    const ang = baseA + spin * age * (0.04 + 0.28 * ALIEN_TUNING.activeSwirl) / vK;
    const maxEmitR = plan.L ? plan.L * 0.39 : Infinity;
    const activeR = ringR * (0.98 + 0.42 * ((i * 0.37 + 0.2) % 1));
    const openR = Rx * (1.28 + 0.38 * ((i * 0.37 + 0.2) % 1));
    const r = Math.min(maxEmitR, activeR + (openR - activeR) * openEnv);
    const sx = Math.cos(ang) * r;
    const sz = Math.sin(ang) * r;
    const sy = (4.2 + (i % 3) * 5.2) * Math.min(2.4, vK);
    const inv = 1 / Math.max(1, r);
    const rx = -sx * inv, rz = -sz * inv;
    const tx = -rz * spin, tz = rx * spin;
    const spd = ((22 + 16 * str) * (0.85 + 0.3 * ((i + 1) & 1)) * (1 - 0.55 * openEnv)) * vK;
    const s = out[n++];
    s.kind = 0;
    s.priority = true;
    s.x = sx;
    s.y = sy;
    s.z = sz;
    s.r = clamp(Rx * (0.52 + 0.14 * openEnv), 13, 52);
    const densBoost = 1.0 + 0.95 * openEnv;
    s.fine = (2.15 + 0.85 * (i & 1)) * outerGain * densBoost;
    s.coarse = (1.22 + 0.45 * (i & 1)) * outerGain * densBoost;
    s.heat = 0.0;
    s.char = (0.36 + 0.18 * ((i + 1) & 1)) * outerGain * densBoost;
    // Direct straight-inward velocity by default (activeSwirl = 0); tiny optional swirl only if raised in /dev
    const swirlK = ALIEN_TUNING.activeSwirl;
    const radK = Math.sqrt(Math.max(0.1, 1 - swirlK * swirlK));
    s.vx = (rx * radK + tx * swirlK) * spd;
    s.vy = (Ry * 0.42 - sy) * 0.55 * (1 - openEnv) + (11.5 + 4.5 * (i % 3)) * vK * openEnv;
    s.vz = (rz * radK + tz * swirlK) * spd;
  }

  // 3 inner contact-ring crimson plasma filament injectors hugging the rim & feeding into the dome
  const nInner = Math.min(3, MAX_SOURCES - n);
  for (let i = 0; i < nInner; i++) {
    const baseA = (i / 3) * Math.PI * 2 + 0.6 + rand() * 0.4;
    const ang = baseA + spin * age * (0.06 + 0.85 * ALIEN_TUNING.activeSwirl) / vK;
    const r = Rx * (1.26 + 0.22 * Math.sin(age * 1.9 + i * 2.1));
    const sx = Math.cos(ang) * r;
    const sz = Math.sin(ang) * r;
    const sy = (2.0 + 2.6 * (i % 2)) * Math.min(2.6, vK);
    const inv = 1 / Math.max(1, r);
    const rx = -sx * inv, rz = -sz * inv;
    const tx = -rz * spin, tz = rx * spin;
    const spd = (28 + 18 * str) * vK;
    const s = out[n++];
    s.kind = 0;
    s.priority = true;
    s.x = sx;
    s.y = sy;
    s.z = sz;
    s.r = clamp(Rx * 0.40, 8, 34);
    s.fine = 1.05 * str;
    s.coarse = 0.42 * str;
    s.heat = (1.95 + 0.55 * (riftState.collapsePinch || 0)) * str;
    s.char = 0.24 * str;
    const swirlK2 = ALIEN_TUNING.activeSwirl;
    const radK2 = Math.sqrt(Math.max(0.1, 1 - swirlK2 * swirlK2));
    s.vx = (rx * radK2 + tx * swirlK2) * spd;
    s.vy = 2.6 + Ry * 0.22;
    s.vz = (rz * radK2 + tz * swirlK2) * spd;
  }

  return n;
}

/**
 * Meteor-grade 3D fluid character & seeded asymmetric rim lobes for Phase 3-4
 * rift aftermath (in-place handoff after pinch-off). Heavy load + moderate vorticity
 * + full 3-octave spread produce coherent rolling gravity-current billows on the
 * incompressible Jacobi solver instead of fragmented high-vorticity crumbs.
 */
export function riftAftermathCharacter(refRx = 44, seed = 1) {
  const rx = Math.max(12, refRx || 44);
  const rand = rng(((seed >>> 0) ^ 0x4f91b3) >>> 0);
  const nLobes = MAX_SOURCES;
  const lobes = [];
  for (let i = 0; i < nLobes; i++) {
    lobes.push({
      angle: ((i + 0.68 * rand()) / nLobes) * Math.PI * 2,
      jit: rand(),
      scale: 0.64 + 0.68 * rand(),
    });
  }
  return {
    C: {
      settleFine: 0.16,
      settleCoarse: 2.0,
      buoyancy: 0.0,
      load: 3.1,
      vorticity: 0.90,
      cool: 11.0,
      deposit: 1.5,
      frontLift: clamp(rx * 0.44, 18, 48),
      spread: 1.05,
    },
    lobes,
    travel: clamp(1.35 * Math.pow(rx / 44, 0.35), 1.0, 2.2),
  };
}

/**
 * Phase 3-4 Sedov-like decompression blast front for the meteor/nuclear uFront path.
 * Launches rapidly outward from the compressed collar (r0 = 0.62 * refRx) and leaves
 * an expanding hollow eye (innerCut) where surface scouring stays zero.
 */
export function riftAftermathRingsAt(plan, rb, rbAge) {
  if (!rb || !(rbAge >= 0)) return NO_RINGS;
  const refRx = Math.max(12, rb.refRx || 36);
  const str = clamp(rb.strength ?? ALIEN_TUNING.reboundStrength ?? 4.4, 0, 6.0);
  const radMul = clamp(rb.radiusMul ?? ALIEN_TUNING.reboundRadiusMul ?? 3.2, 2.0, 14.0);
  const frontSpd = clamp(ALIEN_TUNING.reboundFrontSpeed ?? 3.5, 0.4, 3.5);
  const hollow = clamp(ALIEN_TUNING.reboundHollow ?? 1, 0, 1.0);
  const scourMul = clamp(ALIEN_TUNING.reboundScour ?? 0.18, 0, 2.0);
  const rMax = Math.min((plan.L || 456) * 0.41, refRx * Math.max(2.9, radMul * 0.88));
  const r0 = refRx * 0.62;
  const travel = clamp(1.35 * Math.pow(refRx / 44, 0.35), 1.0, 2.2) / Math.max(0.6, frontSpd / 2.25);
  const dur = 0.55 + 0.35 * Math.min(1.6, refRx / 44);
  const r = r0 + (rMax - r0) * Math.sqrt(clamp01(rbAge / travel));
  const behind = rbAge - travel;
  const push = Math.exp(-Math.max(0, behind) / Math.max(0.35, dur * 1.4));
  const strK = Math.min(1.65, Math.max(0.05, str / 3.4));
  const innerCut = hollow > 0.01 ? Math.max(refRx * (0.42 + 0.34 * hollow), r * (0.34 + 0.34 * hollow)) : 0;
  const front = str > 0.01 && behind < dur * 5.2 ? {
    r: Math.min(r, rMax),
    w: Math.max(10, refRx * 0.28),
    accel: (82 + 42 * Math.min(1.4, refRx / 44)) * strK * push,
    lift: clamp(refRx * 0.44, 18, 48),
    scour: 9.2 * scourMul * push * (1 - 0.50 * clamp01((r - r0) / Math.max(1, rMax - r0))),
  } : null;
  const ambient = clamp01((rbAge - travel * 0.85) / (dur * 3.8 + 2.2));
  return { front, landing: null, curtain: null, ambient, innerCut, travel, rMax };
}

/**
 * Phase 3 post-pinch-off hollow decompression collar emitters (exact kind=0 sphere
 * sources as meteor/nuclear). Zero emitter at (0, 0): 8 seeded asymmetric rim lobes
 * launch radially outward AND upward right around the former void rim, leaving a
 * clean hollow cavity that widens as the incompressible solver rolls the wall over.
 */
export function alienReboundSourcesAt(plan, rb, rbAge, out) {
  if (!rb || !(rbAge >= 0)) return 0;
  const scourMul = clamp(ALIEN_TUNING.reboundScour ?? 0.18, 0, 2.0);
  const str = clamp(rb.strength ?? ALIEN_TUNING.reboundStrength ?? 4.4, 0, 6.0);
  if (scourMul <= 0.01 || str <= 0.01) return 0;
  const plumeDur = 1.55;
  if (rbAge >= plumeDur) return 0;
  const refRx = Math.max(12, rb.refRx || 36);
  const strK = Math.min(1.6, Math.max(0.25, str / 3.4));
  const vK = Math.sqrt(Math.max(1, refRx / 44));
  const env = smooth(0, 0.04, rbAge) * Math.pow(1 - rbAge / plumeDur, 1.35);
  if (env <= 0.005) return 0;
  const lobes = plan.lobes?.length ? plan.lobes : riftAftermathCharacter(refRx, rb.seed ?? plan.seed ?? 1).lobes;
  let n = 0;
  for (let i = 0; i < lobes.length && n < MAX_SOURCES; i++) {
    const lobe = lobes[i];
    const dx = Math.cos(lobe.angle), dz = Math.sin(lobe.angle);
    const r = Math.min((plan.L || 456) * 0.34, refRx * (0.86 + 0.28 * lobe.jit));
    const outV = (48 + 34 * lobe.scale) * strK * vK;
    const upV = (26 + 22 * lobe.scale) * strK * vK;
    const s = out[n++];
    s.kind = 0;
    s.priority = true;
    s.x = dx * r;
    s.y = (3.5 + 4.5 * lobe.jit) * Math.min(1.8, vK);
    s.z = dz * r;
    s.r = clamp(refRx * (0.36 + 0.16 * lobe.scale), 16, 56);
    s.fine = 2.6 * env * lobe.scale * scourMul;
    s.coarse = 2.2 * env * lobe.scale * scourMul;
    s.heat = 0.0;
    s.char = 0.85 * env * lobe.scale * scourMul;
    s.vx = dx * outV;
    s.vy = upV;
    s.vz = dz * outV;
  }
  return n;
}

// ---------------------------------------------------------------------------
// Footstep (stride) dust: a moving domain fed by transient contact sources.
// Two source kinds share the 8 solver source slots:
//   kind 1  ground-effect radial wall jet: the air squeezed out from under a
//           descending pad runs out along the street, decelerating, and rolls
//           up into a vortex ring at its head (shader: meteor-field.js).
//           Packed as A = (x, y, z, frontR), B = (fine, coarse, lobeAmp, yaw),
//           C = (frontSpeed, headH, padR, 1).
//   kind 0  structural-collapse plume at a crushed building (sphere source).
// ---------------------------------------------------------------------------

// Mineral load per surface. Colours are sRGB picks for the fine fraction.
export const STRIDE_SURFACE = Object.freeze({
  asphalt: Object.freeze({ fine: 0.8, coarse: 0.5, col: '#625f5b' }),
  concrete: Object.freeze({ fine: 1.15, coarse: 0.85, col: '#a29d95' }),
  soil: Object.freeze({ fine: 1.45, coarse: 1.05, col: '#8b7258' }),
  grass: Object.freeze({ fine: 0.75, coarse: 0.55, col: '#77684f' }),
  roof: Object.freeze({ fine: 1.05, coarse: 0.95, col: '#958f86' }),
  water: Object.freeze({ fine: 0.22, coarse: 0, col: '#c9cdd0' }),
});
export const strideSurface = m => STRIDE_SURFACE[m] || STRIDE_SURFACE.concrete;

const STRIDE_RINGS = Object.freeze({ ambient: 0.6, front: null, landing: null, curtain: null });
export function strideRingsAt() { return STRIDE_RINGS; }

/** Pad, load and contact speed of a FootContact, normalised. */
export function strideJet(contact) {
  const padR = Math.max(3, contact.padR || 12);
  const loadK = clamp01(contact.loadK ?? 0.7);
  const vy = clamp(Math.abs(Math.min(0, contact.vy ?? -3)), 0.5, 12);
  // Squeeze-film exit speed: crisp visible ground-effect dust billow rolling outward from under the spiked foot.
  const U0 = clamp(14 + 0.95 * padR * loadK + 2.6 * vy, 12, 48);
  const run = padR * (2.2 + 4.4 * loadK) * (0.80 + 0.05 * Math.min(vy, 8));
  return { padR, loadK, vy, U0, run };
}

/** Domain for the stride slot, sized around the tripod body so ALL 3 feet fit simultaneously! */
export function strideVolumePlan(contact, wind = { x: 0, z: 0 }) {
  const padR = Math.max(3, contact.padR || 12);
  const Hw = contact.H || 200;
  const all3 = ALIEN_TUNING.footSmokeAll3 > 0.5;
  const radMul = Math.max(0.4, ALIEN_TUNING.footSmokeRadius || 0.58);
  const baseL = all3 ? Math.max(padR * 22, Hw * 1.45) : (padR * 18);
  const minAll3 = Math.max(260, Hw * 0.92);
  const L = clamp(baseL * radMul, all3 ? minAll3 : 128, 560);
  const H = clamp(Hw * 0.14, 24, 68);
  const cx = all3 && Number.isFinite(contact.bodyX) ? contact.bodyX : contact.x;
  const cz = all3 && Number.isFinite(contact.bodyZ) ? contact.bodyZ : contact.z;
  return {
    alien: false,
    stride: true,
    nuclear: false,
    cx,
    cz,
    L,
    H,
    floor: -6,
    life: Infinity,
    hx: 1,
    hz: 0,
    skew: 0,
    seed: (contact.seed ?? 1) >>> 0,
    padR,
    energy: { travel: Infinity },
    windX: wind.x || 0,
    windZ: wind.z || 0,
    C: {
      settleFine: 0.032,
      settleCoarse: 1.6,
      buoyancy: 1.2,
      load: 0.25,
      vorticity: 1.1,
      cool: 6,
      deposit: 1.2,
      frontLift: 10,
      spread: 0.3,
    },
  };
}

export function createStridePool() {
  return Array.from({ length: MAX_SOURCES }, () => ({
    live: false, priority: false, hollow: false, kind: 0, t0: 0, life: 0, gain: 0, x: 0, y: 0, z: 0,
    padR: 0, U0: 0, run: 0, tau: 1, yaw: 0, lobe: 0, fine: 0, coarse: 0,
    h: 0, r: 0, heat: 0, soot: 0, vy: 0, decay: 1,
  }));
}

function remaining(s, now) { return s.live ? s.gain * Math.max(0, 1 - (now - s.t0) / s.life) : -1; }
function claim(pool, now, isPrio = false) {
  let best = -1, bw = Infinity;
  for (let i = 0; i < pool.length; i++) {
    const w = remaining(pool[i], now);
    if (w < 0) return pool[i];
    if (!isPrio && pool[i].priority) continue;
    const score = w + (pool[i].priority ? 1e4 : 0);
    if (score < bw) { bw = score; best = i; }
  }
  if (best < 0) {
    best = 0;
    for (let i = 1; i < pool.length; i++) {
      const w = remaining(pool[i], now);
      if (w < remaining(pool[best], now)) best = i;
    }
  }
  return pool[best];
}

/**
 * Turn one FootContact into transient sources (1 wall jet + up to 2 collapse
 * plumes at the tallest crushed buildings). Copies everything it needs: the
 * contact and its crushedPos array are not retained.
 * @param t0 when the sources start (later than now while the domain moves)
 * @param maxRun the longest run-out the current domain can hold
 * @param cell horizontal cell size, so a plume never falls between cell centres
 */
export function strideIngest(pool, contact, t0, groundY, maxRun, cell, now = t0) {
  const j = strideJet(contact);
  const surf = strideSurface(contact.material);
  const radMul = Math.max(0.4, ALIEN_TUNING.footSmokeRadius || 0.92);
  const gainMul = Math.max(0, ALIEN_TUNING.footSmokeGain ?? 0.92);
  const lifeMul = Math.max(0.3, ALIEN_TUNING.footSmokeLife || 0.95);
  const emergeK = contact.emergence ? 0.92 : 1.0;
  const massK = Math.max(0.5, contact.massScale || 1.0);
  const isPrio = !!(contact.priority || contact.aftermath);
  const runMul = contact.jetRunMul ?? radMul;
  const spdMul = contact.jetSpeedMul ?? 1.0;
  const run = Math.min(j.run * runMul * Math.sqrt(massK) * (contact.emergence ? 0.88 : 1.0), Math.max(j.padR * 2.4, maxRun));
  const s = claim(pool, now, isPrio);
  s.live = true; s.priority = isPrio; s.hollow = !!contact.hollow; s.kind = 1; s.t0 = t0;
  s.x = contact.x; s.y = groundY; s.z = contact.z;
  s.padR = j.padR; s.U0 = clamp(j.U0 * Math.pow(massK, 0.25) * spdMul, 12, 165); s.run = run;
  s.tau = Math.max(0.45, (run - j.padR) / s.U0);
  s.life = contact.lifeSec ? clamp(contact.lifeSec, 1.5, 22) : Math.min(16, (2.2 * s.tau + 1.8) * lifeMul * Math.pow(massK, 0.35));
  s.yaw = contact.yaw || 0;
  s.lobe = contact.lobeAmp != null ? clamp(contact.lobeAmp, 0, 0.92) : clamp((ALIEN_TUNING.footSmokeLobes ?? 0.38) + 0.14 * j.loadK, 0, 0.85);
  const gBase = (0.68 + 0.82 * j.loadK) * (0.78 + 0.04 * j.vy) * (contact.massScale ? Math.max(1.0, gainMul) : gainMul) * emergeK * massK;
  s.gain = contact.gainMul != null ? gBase * contact.gainMul : gBase;
  s.fine = 1.45 * surf.fine * s.gain;
  s.coarse = 0.95 * surf.coarse * s.gain;
  let added = 1;
  const crushed = contact.crushedPos;
  if (crushed && crushed.length) {
    let a = -1, b = -1;
    for (let i = 0; i < crushed.length; i++) {
      const p = crushed[i];
      if (!p || !Number.isFinite(p.x + p.z)) continue;
      if (a < 0 || (p.h || 0) > (crushed[a].h || 0)) { b = a; a = i; }
      else if (b < 0 || (p.h || 0) > (crushed[b].h || 0)) b = i;
    }
    for (const k of [a, b]) {
      if (k < 0) continue;
      const p = crushed[k], h = clamp(p.h || 12, 4, 220);
      const q = claim(pool, now);
      q.live = true; q.kind = 0; q.t0 = t0;
      q.x = p.x; q.z = p.z; q.y = groundY; q.h = h;
      q.r = Math.max(cell * 1.6, clamp(5 + 0.12 * h, 6, 28));
      q.decay = 1.4 + 0.012 * h;
      q.life = Math.min(9, q.decay * 4);
      q.gain = clamp(0.5 + h / 80, 0.5, 2.2);
      q.fine = 0.9 * q.gain; q.coarse = 2.1 * q.gain; q.heat = 0.22 * q.gain; q.soot = 0.55 * q.gain;
      q.vy = 2.5 + 0.035 * h;
      added++;
    }
  }
  return added;
}

/** Front radius, front speed and head height of a wall jet at age t. */
export function strideFront(s, t) {
  const e = Math.exp(-Math.max(0, t) / s.tau);
  const rf = s.padR + (s.run - s.padR) * (1 - e);
  return { rf, Uf: s.U0 * e, headH: Math.max(3.2, 2.2 + 0.11 * rf) };
}

/**
 * Live stride sources relative to the domain origin (cx, cy, cz), written into
 * out[] in the solver's source layout. Expired sources are retired here.
 */
export function strideSourcesAt(pool, now, cx, cy, cz, out) {
  let n = 0;
  // Pass 0 emits priority (e.g. carcass death wall-jet) sources first so older footsteps can never starve them.
  for (let pass = 0; pass < 2; pass++) {
    for (const s of pool) {
      if (!s.live || !!s.priority !== (pass === 0)) continue;
      const t = now - s.t0;
      if (t > s.life) { s.live = false; continue; }
      if (t < 0 || n >= out.length) continue;
      const o = out[n];
      const fade = 1 - smooth(s.life * 0.7, s.life, t);
      o.priority = !!s.priority;
      if (s.kind === 1) {
        const { rf, Uf, headH } = strideFront(s, t);
        // Saltation threshold: the front only lifts dust while it blows hard enough.
        const lift = smooth(4, 14, Uf) * fade;
        o.x = s.x - cx; o.y = s.y - cy; o.z = s.z - cz; o.r = rf;
        o.fine = s.fine * lift; o.coarse = s.coarse * lift; o.heat = s.lobe; o.char = s.yaw;
        o.vx = Uf * fade; o.vy = headH; o.vz = s.padR; o.kind = s.hollow ? 2 : 1;
      } else {
        const env = (1 - Math.exp(-t / 0.35)) * Math.exp(-t / s.decay) * fade;
        o.x = s.x - cx; o.y = s.y - cy + s.h * 0.2; o.z = s.z - cz; o.r = s.r;
        o.fine = s.fine * env; o.coarse = s.coarse * env; o.heat = s.heat * env; o.char = s.soot * env;
        o.vx = 0; o.vy = s.vy * (0.4 + 0.6 * env); o.vz = 0; o.kind = 0;
      }
      n++;
    }
  }
  return n;
}
