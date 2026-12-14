import { clamp, lerp } from './event-director.js';

/**
 * Rules that decide which sound a world object makes, kept free of Web Audio so they can be
 * tested in Node. A sound exists only when something in the world emits it: the building's
 * mapped function, the vehicle's class and id, the distance to the strike.
 */

/** Engine model in the worklet: 0 car, 1 scooter, 2 bajaj, 3 heavy diesel. */
export const VEH_TYPE_CODE = {
  car: 0, taxi: 0, mikro: 0, boxvan: 0,
  moto: 1,
  bajaj: 2,
  bus: 3, coach: 3, truck: 3, container: 3,
};

export const isHeavyVehicle = (type) => VEH_TYPE_CODE[type] === 3;

/** Stable 0..1 hash of a vehicle id; the same vehicle keeps the same voice for its whole life. */
export function idHash01(id, salt = 0) {
  let h = (Math.imul((id | 0) + 0x9e3779b9, 0x85ebca6b) ^ Math.imul(salt + 1, 0xc2b2ae35)) >>> 0;
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0;
  h ^= h >>> 12; h = Math.imul(h, 0x297a2d39) >>> 0;
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

// Where each class sits between a small, bright engine (+1) and a large, dull one (-1).
const CLASS_TONE = {
  car: 0.05, taxi: 0.15, mikro: -0.35, boxvan: -0.5,
  moto: 0, bajaj: 0,
  bus: 0.1, coach: -0.2, truck: -0.4, container: -0.7,
};

/** Engine character in -1..1, from the vehicle's class and its own id. */
export function vehicleTone(type, id) {
  return clamp((CLASS_TONE[type] ?? 0) + (idHash01(id, 1) * 2 - 1) * 0.6, -1, 1);
}

export const HORN_STYLES = {
  moto: ['tin_double', 'tin_short', 'tin_quick_triple'],
  car: ['denso_keong', 'hella_snail', 'denso_double', 'polite_tap'],
  heavy: ['tj_dual_air', 'truck_deep_air', 'tj_short_air'],
};

/** The horn a given vehicle carries: one style and one pitch, the same every time it honks. */
export function hornIdentity(type, id) {
  const family = isHeavyVehicle(type) ? 'heavy' : (type === 'moto' || type === 'bajaj') ? 'moto' : 'car';
  const styles = HORN_STYLES[family];
  return {
    family,
    style: styles[Math.floor(idHash01(id, 2) * styles.length) % styles.length],
    pitchMul: 1 + (idHash01(id, 3) * 2 - 1) * 0.08,
  };
}

/**
 * A city-wide schedule (CFD, Friday prayer) is audible only where its people or bicycles are.
 * `localEvidence` is the 0..1 share of them around the listener.
 */
export const localEventK = (scheduleK, localEvidence) => clamp(scheduleK || 0, 0, 1) * clamp(localEvidence || 0, 0, 1);

// A name can add a venue only where the mapped function leaves room for one. A hospital or a
// police station named after its district is not a market.
const NAME_HOST_TYPES = new Set(['', 'yes', 'commercial', 'retail', 'mall', 'supermarket', 'kiosk']);
const MARKET_NAME_RE = /\b(pasar|market|itc)\b/i;
const NIGHT_NAME_RE = /\b(bar|pub|club|lounge|cafe|kopi|bistro|resto|restaurant|m bloc)\b/i;
const NIGHT_TYPES = new Set(['bar', 'biergarten', 'cafe', 'restaurant', 'food_court']);

export const isMarketBuilding = (type, name) =>
  type === 'marketplace' || (NAME_HOST_TYPES.has(type || '') && MARKET_NAME_RE.test(name || ''));

export const isNightlifeBuilding = (type, name) =>
  NIGHT_TYPES.has(type) || (NAME_HOST_TYPES.has(type || '') && NIGHT_NAME_RE.test(name || ''));

/**
 * How one lightning strike is heard at `dist3D` metres. Sound takes dist/343 s to arrive. A close
 * strike is mostly crack; a far one is mostly a long low roll, because the highs are absorbed and
 * the channel's far end arrives seconds after its near end.
 */
export function planThunder(dist3D, isSecondary = false) {
  const d = Number.isFinite(dist3D) ? Math.max(0, dist3D) : 0;
  const far = clamp(d / 2400, 0, 1);
  return {
    delay: clamp(d / 343, 0.03, 12),
    rollCount: isSecondary ? 1 : d > 700 ? 3 : 2,
    rollGain: lerp(0.3, 1.0, far) * (isSecondary ? 0.6 : 1),
    rollRate: lerp(0.9, 0.62, far),
    rollCutHz: lerp(520, 240, far),
    // Lift 150 Hz and below so the weight survives on speakers that cannot play 30..70 Hz.
    shelfDb: lerp(4, 6, far),
  };
}

/** Leading near-silence trimmed from thunder_0..4.mp3 (ffmpeg 20 ms RMS > -20 dB minus 40 ms pre-ramp). */
export const THUNDER_ONSET_SEC = {
  thunder_0: 0.46,
  thunder_1: 0.54,
  thunder_2: 0.48,
  thunder_3: 0.20,
  thunder_4: 0.46,
};

/**
 * Sentence boundaries of `station_pa_indo.mp3` as [start s, length s], measured from its pauses
 * (ffmpeg silencedetect, -34 dB, 0.28 s). Speech starts at a sentence, never mid-word.
 */
export const STATION_PA_PHRASES = [[0.99, 3.15], [4.6, 4.16], [9.54, 3.3], [13.48, 2.5]];

/** Distance of every axle behind the head of the train, in metres, front to back (4 per car). */
export function axleOffsets(nCars, carPitch, bogieHalf, carCentres = null, wheelbase = 2.1) {
  const out = [];
  for (let i = 0; i < nCars; i++) {
    const c = carCentres ? carCentres[i] : i * carPitch + carPitch * 0.5;
    for (const bogie of [c - bogieHalf, c + bogieHalf]) out.push(bogie - wheelbase / 2, bogie + wheelbase / 2);
  }
  return out;
}

/**
 * Axles that rolled over a rail joint within `reach` metres of `nearS` while the head moved from
 * `hPrev` to `hNow`. Joints sit every `barLen` metres along the track. Writes
 * [axle, joint, metresPastJoint] triples into `out` and returns how many. metresPastJoint / speed
 * is how long ago that wheel struck, so the hit can be placed at its true time whatever the tick.
 */
export function axleJointCrossings(hPrev, hNow, dir, offsets, barLen, nearS, reach, out) {
  const step = hNow - hPrev;
  if (step === 0 || Math.abs(step) > barLen) return 0;
  let n = 0;
  for (let a = 0; a < offsets.length; a++) {
    const s1 = hNow - dir * offsets[a];
    const j0 = Math.floor((s1 - step) / barLen), j1 = Math.floor(s1 / barLen);
    if (j0 === j1) continue;
    const joint = step > 0 ? j1 : j0;
    const jS = joint * barLen;
    if (Math.abs(jS - nearS) > reach) continue;
    out[n++] = a; out[n++] = joint; out[n++] = Math.abs(s1 - jS);
  }
  return n / 3;
}

/**
 * Rolling loudness against speed (0..1.25 of line speed). Wheel-rail noise grows faster than
 * speed, so a train creeping into a platform is mostly its joint hits, not a slowed-down roar.
 */
export const rollingLevel = (spdN) => 0.3 + 2.3 * Math.pow(clamp(spdN, 0, 1.25), 1.5);

/** Speed of sound used by the aircraft pitch model, m/s. */
export const SOUND_SPEED = 343;
/** The ear trails the camera focus with this time constant, s. A pan or zoom moves the view, not an observer. */
export const DOPPLER_EAR_TAU = 2.2;
/** Fastest pitch change the aircraft model allows, ln(ratio) per second (about 1.4 semitones/s). */
export const DOPPLER_SLEW = 0.08;
const DOPPLER_EAR_SNAP = 2500;
const DOPPLER_STALE_SEC = 1.5;

/** Per-aircraft state for dopplerStep: eased ear position, smoothed ln(ratio), emission point. */
export function dopplerTrack() {
  return { t: -1e9, ex: 0, ey: 0, ez: 0, ln: 0, ratio: 1, delay: 0, dist: 0, rx: 0, ry: 0, rz: 0 };
}

/**
 * Doppler and propagation delay for a source flying at constant velocity, heard by a static ear.
 * Sound reaching the ear now left the source `delay` seconds ago, so pitch and direction come from
 * that retarded position. The ear eases toward the camera focus, and the ratio is slew-limited, so
 * panning or zooming across an aircraft cannot sweep its pitch like a siren. A real flyby at 320 m
 * and 50 m/s changes ln(ratio) by at most about 0.025 per second, well inside the slew limit.
 */
export function dopplerStep(tr, now, sx, sy, sz, vx, vy, vz, lx, ly, lz) {
  const dt = now - tr.t;
  const fresh = !(dt >= 0 && dt < DOPPLER_STALE_SEC) || Math.hypot(lx - tr.ex, ly - tr.ey, lz - tr.ez) > DOPPLER_EAR_SNAP;
  if (fresh) { tr.ex = lx; tr.ey = ly; tr.ez = lz; }
  else {
    const k = 1 - Math.exp(-dt / DOPPLER_EAR_TAU);
    tr.ex += (lx - tr.ex) * k; tr.ey += (ly - tr.ey) * k; tr.ez += (lz - tr.ez) * k;
  }
  let dx = sx - tr.ex, dy = sy - tr.ey, dz = sz - tr.ez;
  // Two fixed-point passes solve |p - v*delay - ear| = c*delay to well under a millisecond for subsonic sources.
  let delay = Math.hypot(dx, dy, dz) / SOUND_SPEED;
  for (let i = 0; i < 2; i++) delay = Math.hypot(dx - vx * delay, dy - vy * delay, dz - vz * delay) / SOUND_SPEED;
  tr.rx = sx - vx * delay; tr.ry = sy - vy * delay; tr.rz = sz - vz * delay;
  dx = tr.rx - tr.ex; dy = tr.ry - tr.ey; dz = tr.rz - tr.ez;
  const dist = Math.max(1, Math.hypot(dx, dy, dz));
  const vAway = (vx * dx + vy * dy + vz * dz) / dist;
  const target = Math.log(SOUND_SPEED / (SOUND_SPEED + clamp(vAway, -0.6 * SOUND_SPEED, 0.6 * SOUND_SPEED)));
  if (fresh) tr.ln = target;
  else {
    const step = DOPPLER_SLEW * dt;
    tr.ln += clamp((target - tr.ln) * (1 - Math.exp(-dt / 0.35)), -step, step);
  }
  tr.t = now; tr.ratio = Math.exp(tr.ln); tr.delay = delay; tr.dist = dist;
  return tr;
}

// Share of what the listener hears that lies in a blasted district: the
// centre and a ring at 60% of the hearing radius, each 0 (untouched) to 1
// (flattened, or inside the bowl). Flattened only once the front has passed.
const RING = Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]);
export function devastationAround(sim, x, z, radius) {
  const impacts = sim?.ledger?.impacts;
  if (!impacts?.length || typeof sim.pressure !== 'function') return 0;
  const at = (px, pz) => {
    let dead = 0;
    for (const e of impacts) {
      if (e.secondary) continue;
      const d = Math.hypot(px - e.x, pz - e.z);
      if (d <= (e.crater || 0)) return 1;
      if (d > e.reach * 1.1 || (sim.wave && sim.wave(e) < d)) continue;
      dead = Math.max(dead, Math.min(1, Math.max(0, (sim.pressure(e, px, pz) - 0.05) / 0.4)));
    }
    return dead;
  };
  let sum = 2 * at(x, z);
  for (const [c, s] of RING) sum += at(x + c * radius * .6, z + s * radius * .6);
  return sum / (2 + RING.length);
}
