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
  const { s, steep, travel } = e.energy ?? impactEnergy(e);
  const heading = Math.atan2(e.vz || 0, e.vx || 0);
  const spokes = (lite ? 12 : 18) + Math.round(s * (lite ? 4 : 8));
  const samples = [];
  const total = spokes * 4;
  for (let i = 0; i < spokes; i++) {
    const bearing = heading + TAU * (i + .45 * rand()) / spokes;
    for (let j = 0; j < 4; j++) {
      const idx = i * 4 + j;
      const a = bearing + (rand() - .5) * .22;
      // Continuous radial fill from near-rim (0.12) to outer wall (0.72) so the
      // inner dust mass stays dense and connected without a hollow core or rings.
      const u = (j + ((idx * 0.61803398875) % 1) * 0.85 + 0.08) / 4;
      const fraction = .12 + .60 * u;
      const d = e.reach * fraction * (1 + .16 * (1 - steep) * Math.cos(a - heading));
      // Faster initial launch directly coupled to shock travel time (Sedov-like pressure sweep).
      const span = travel * (.42 + .52 * fraction) + .18 + rand() * .25;
      samples.push({ dx: Math.cos(a) * d, dz: Math.sin(a) * d,
        span,
        radius: (3.4 + .034 * e.reach) * (.82 + .42 * rand()),
        height: 1.0 + rand() * 1.9 + e.crater * .032,
        heat: .12 + .06 * rand() + .05 * s, density: .36 + .28 * rand() });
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
