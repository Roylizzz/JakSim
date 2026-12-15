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

// Several uneven spokes of material behind the first pressure front. Sample
// the interior, not another circumference. All times share the contact clock.
export function meteorDustPlan(e, lite) {
  const rand = rng(e.seed ^ 0x39d9e7);
  const energy = e.energy ?? impactEnergy(e);
  const heading = Math.atan2(e.vz || 0, e.vx || 0);
  const skirt = Math.min(.09, .19 * (1 - energy.steep));
  const spokes = (lite ? 12 : 18) + Math.round(energy.s * (lite ? 4 : 8));
  const samples = [];
  for (let i = 0; i < spokes; i++) {
    const bearing = heading + TAU * (i + .68 * rand()) / spokes;
    for (let j = 0; j < 4; j++) {
      const a = bearing + (rand() - .5) * .32;
      const fraction = .055 + .168 * (j + .23 + .64 * rand());
      const d = e.reach * fraction * (1 + skirt * Math.cos(a - heading));
      const x = e.x + Math.cos(a) * d, z = e.z + Math.sin(a) * d;
      const strength = peakPressure(e, x, z);
      samples.push({ x, z, time: e.time + arrival(e, d) + .068 + .12 * rand() + .12 * fraction,
        radius: (2.7 + .024 * e.reach) * (.65 + .7 * rand()) * (1 + fraction * .45),
        life: (10 + 12 * energy.s) * (.87 + .26 * rand()), strength, rough: rand() });
    }
  }
  return { samples: samples.sort((a, b) => a.time - b.time), cursor: 0 };
}

// Same contact/pressure timing as sim.field, evaluated for this packet's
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
