import { arrival, impactEnergy, peakPressure } from './energy.js';
import { nuclearSweepOf } from './nuclear-tuning.js';

// Surface-burst blast flow, independent of the meteor curtain. One radial
// velocity field drives every dust parcel:
//   outflow   the blast wind behind the front, strongest where the pressure
//             was, dying away over a few positive-phase durations;
//   afterwind once the fireball rises, air is drawn back toward ground zero
//             along the surface and up into the stem;
//   updraft   inside the stem radius the inflow turns upward.
// Gameplay tuning, not a hydrocode, but continuous in space and time. The
// numbers live in nuclear-tuning.js SWEEP (the ?dev panel edits them).

const unit = x => Math.max(0, Math.min(1, x));
const smooth = x => (x = unit(x), x * x * (3 - 2 * x));

export function blastFlow(e, x, z, t, out) {
  const dx = x - e.x, dz = z - e.z, d = Math.max(1, Math.hypot(dx, dz));
  const E = e.energy ??= impactEnergy(e), K = nuclearSweepOf(e);
  const behind = t - e.time - arrival(e, d);
  let radial = 0, up = 0;
  if (behind > 0) {
    // Dust-laden air: the loading carries roughly 120-230 m before the
    // positive phase is spent, so the field behind the front stays filled.
    // Blocks, avenues and open ground pass the flow unevenly: the surge
    // reaches further along some bearings, so its edge is never a circle.
    const th = Math.atan2(dz, dx), ph = (e.seed || 0) * .7;
    const lk = K.lobes / .22;
    const lobes = 1 + lk * (.22 * Math.sin(3 * th + ph) + .14 * Math.sin(7 * th + 2.3 * ph) + .08 * Math.sin(13 * th - ph));
    const vmax = K.surge * Math.max(.1, lobes);
    radial = vmax * Math.min(1, peakPressure(e, x, z)) * Math.exp(-behind / E.duration) * Math.min(1, behind * 10);
  }
  const age = t - e.time, stem = (e.radius || 24) * K.feed;
  const draw = smooth((age - E.travel * K.drawDelay) / 6) * Math.exp(-Math.max(0, age - E.travel * K.drawDelay) / Math.max(1, K.drawLife));
  if (draw > 0) {
    const reachIn = unit(1.15 - d / e.reach);
    radial -= K.inflow * draw * reachIn * Math.min(1, (stem / d) ** .45) * smooth(d / stem);
    up = K.updraft * draw * Math.exp(-((d / (stem * 1.4)) ** 2));
  }
  out.x = radial * dx / d;
  out.z = radial * dz / d;
  out.y = up;
  out.radial = radial;
  return out;
}

// Weight of the blast-driven field in a parcel's motion: total at the
// front, decaying as the flow expands, drags and mixes. Never a switch.
export function blastWeight(e, behind) {
  const E = e.energy ??= impactEnergy(e);
  return Math.exp(-Math.max(0, behind) / (E.duration * 2.5));
}
// Weight of the ambient wind: grows as the blast weight decays, sooner aloft
// where the parcel has left the surface layer and meets more shear.
export function ambientWeight(e, behind, h) {
  return (1 - blastWeight(e, behind)) * smooth(behind / 18 + h / Math.max(60, e.altitude * .35));
}

// Ground scars: thermal char near ground zero, blast-stripped and
// dust-buried ground out to the reach. Shared uniforms, so geometry that
// streams in later is scarred the same way.
export const MAX_SCARS = 4;
export function writeScars(uniforms, sim) {
  if (!uniforms?.uScars) return;
  const out = uniforms.uScars.value;
  let n = 0;
  const events = sim?.ledger?.impacts || [];
  for (let i=events.length-1; i>=0 && n<MAX_SCARS; i--) {
    const e = events[i];
    if (!e.nuclear || e.water) continue;
    out[n * 4] = e.x; out[n * 4 + 1] = e.z;
    out[n * 4 + 2] = 1 / e.reach;
    out[n * 4 + 3] = Math.max(0, sim.time - e.time);
    n++;
  }
  uniforms.uScarCount.value = n;
}
