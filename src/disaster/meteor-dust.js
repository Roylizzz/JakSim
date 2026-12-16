import { arrival, impactEnergy, peakPressure } from './energy.js';
import { rng } from './random.js';

const clamp = v => Math.max(0, Math.min(1, v));
const TAU = 2 * Math.PI;

const smooth = v => { const t = clamp(v); return t*t*(3-2*t); };

// The trailing roll shares the contact clock and a terrain-following mesh
// with the fast refractive shock. Dust and object motion share this clock,
// without publishing a second impact or cutting another crater.
export function createLastWave(e) {
  const energy = e.energy ?? impactEnergy(e);
  return {
    start: e.time + .23 + .26 * energy.s,
    span: 1.26 * energy.travel,
    reach: .92 * e.reach,
    radius: 0, width: 0, gain: 0, done: false,
  };
}

// Only the primary dry meteor carries an object roll. Never give a shard,
// a falling building or another disaster a fresh meteor response.
export function isMeteorRoll(e) {
  return !e.nuclear && !e.secondary && !e.water && !e.chainDepth && !e.quake &&
    (e.size === 'kecil' || e.size === 'besar' || e.size === 'raksasa');
}

// Inverse of the animated crest. Fixed contacts need just one timestamp;
// moving bodies evaluate this against their current position.
export function lastWaveTime(wave, distance) {
  if (distance >= wave.reach) return Infinity;
  const u = .1 + .9 * distance / wave.reach;
  return wave.start + wave.span * ((u * u - .01) / .99);
}

export function lastWaveGain(progress) {
  return smooth(progress / .17) * (1 - smooth((progress - .65) / .35));
}

export function advanceLastWave(wave, time) {
  const t = clamp((time - wave.start) / wave.span);
  const progress = (Math.sqrt(.01 + .99 * t) - .1) / .9;
  wave.radius = wave.reach * progress;
  wave.width = Math.min(wave.radius * .65, 4 + wave.reach * .12);
  wave.gain = lastWaveGain(progress);
  wave.done = t === 1;
}

// Ballistic ejecta curtain. The outermost continuous ejecta lands at
// reachK crater widths; at 45 degrees that range fixes the launch speed
// (R = v^2/g) and so the flight time (sqrt(2) v/g). The curtain's foot is
// where the material in flight now comes down, sweeping out to that range.
// The same formula runs in src/post/meteor-field.js (sizeK = sizeOf).
export const curtainReach = e => 1.7 + 1.1 * Math.max(0, Math.min(1, (e.crater - 19) / 83));
export const curtainSpan = e => Math.SQRT2 * Math.sqrt(curtainReach(e) * e.crater / 9.81);
export function curtainBase(e, age) {
  const u = clamp(age / curtainSpan(e));
  return e.crater * (.26 + (curtainReach(e) - .26) * Math.sqrt(u));
}

// One parcel of air per impact. The early skirt gathers material, then its
// footprint diffuses. Opacity falls with surface density *before* the pool
// reclaims the sheet, independent of the staggered births of individual grains.
export function createDustSheet(e) {
  const { s } = e.energy ?? impactEnergy(e);
  return { start: e.time, life: 22 + 24 * s, time: -1, phase: 0, scale: .74, density: 1 };
}

export function advanceDustSheet(sheet, time) {
  const age = Math.max(0, time - sheet.start);
  sheet.time = time;
  sheet.phase = clamp(age / sheet.life);
  const area = .55 + 3.2 * (1 - Math.exp(-.6 * age)) + 6.5 * sheet.phase;
  sheet.scale = Math.sqrt(area);
  sheet.density = Math.min(1, 4.2 / area) * (1 - smooth((sheet.phase - .38) / .62));
}

// The dusty wake starts inside the contact volume and expands continuously
// under radial blast pressure (stratified smoothly from ground zero out to
// the rolling front — never discrete concentric rings).
export function meteorDustPlan(e, lite) {
  const rand = rng(e.seed ^ 0x39d9e7);
  const { s, travel } = e.energy ?? impactEnergy(e);
  const hv = Math.hypot(e.vx || 0, e.vz || 0), v3 = Math.hypot(e.vx || 0, e.vy || 0, e.vz || 0);
  const skew = v3 > 0 ? Math.min(1, hv / v3) : 0;
  const heading = Math.atan2(e.vz || 0, e.vx || 0);
  const raySeed = ((e.seed ?? 0) % 360) * 0.0174532925;
  const rayCount = 8 + Math.round(4 * s);
  const spokes = (lite ? 12 : 18) + Math.round(s * (lite ? 4 : 8));
  const samples = [];
  for (let i = 0; i < spokes; i++) {
    const bearing = heading + TAU * (i + .45 * rand()) / spokes;
    for (let j = 0; j < 4; j++) {
      const idx = i * 4 + j;
      const a = bearing + (rand() - .5) * .22;
      // Continuous radial fill from right inside the crater rim (0.06) out to outer wall (0.76)
      // shaped into an oblique butterfly lobe + ballistic crater rays (reduces cleanly when skew === 0).
      const u = (j + ((idx * 0.61803398875) % 1) * 0.85 + 0.08) / 4;
      const fraction = .06 + .70 * u;
      const align = Math.cos(a - heading);
      const butterfly = skew > .01 ? Math.max(.56, 1 + .42 * skew * align + .12 * skew * (1 - 2 * align * align)) : 1;
      const rayMod = 1 + .14 * Math.sin(a * rayCount + raySeed);
      const fracEff = Math.min(.92, fraction * butterfly * rayMod);
      const d = e.reach * fracEff;
      // Explosive Sedov-like radial push strictly trailing the supersonic shockwave
      // across the full blast window on every oblique azimuth.
      const span = travel * (.56 + .48 * fracEff) + .22 + rand() * .16;
      const dirDensity = skew > .01 ? Math.max(.58, 1 + .30 * skew * align) : 1;
      samples.push({ dx: Math.cos(a) * d, dz: Math.sin(a) * d,
        span,
        radius: (3.8 + .038 * e.reach) * (.84 + .42 * rand()),
        height: 1.0 + rand() * 1.9 + e.crater * .034,
        heat: .13 + .06 * rand() + .05 * s,
        density: (.42 + .30 * rand()) * dirDensity * (.90 + .20 * rayMod) });
    }
  }
  return samples;
}

// Same contact
// own impact. Other impacts cannot silently become its source.
export function meteorDustWind(e, x, z, t, out, wave) {
  out.x = out.z = out.roll = 0;
  const dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz);
  if (!(d > .01 && d < e.reach)) return out;
  const energy = e.energy ?? impactEnergy(e);
  const age = t - e.time - arrival(e, d);
  if (age <= 0) return out;
  if (wave?.gain > 0) {
    // Lift already moving material, never respawn a fresh ring of dust.
    const offset = (d - wave.radius) / wave.width;
    out.roll = wave.gain * smooth(1 - Math.abs(offset) / (offset > 0 ? .28 : .68));
  }
  if (age >= energy.duration * 3 && !out.roll) return out;
  const envelope = Math.min(1, age * 8) * Math.exp(-age / (energy.duration * 1.2))
    * clamp((energy.duration * 3 - age) / (energy.duration * .6));
  const intensity = energy.wind * (34 * peakPressure(e, x, z) * envelope + 15 * out.roll) / d;
  out.x = dx * intensity; out.z = dz * intensity;
  return out;
}
