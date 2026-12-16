import { frontRadius, impactEnergy } from './energy.js';
import { MAX_SOURCES } from './meteor-volume.js';
import { nuclearSweepOf } from './nuclear-tuning.js';
import { rng } from './random.js';

// Source choreography for a surface burst in the GPU dust fluid
// (meteor-field.js runs it; the same solver as the meteor sweep, different
// physics in). Nothing here scripts the afterwind: the blast wind pushes the
// air out behind the front, then the hot column over ground zero rises, and
// the pressure projection has to refill what it lifts, so the surface air
// turns and runs back in. The wind, the buildings and the dust load do the
// rest. The mushroom itself stays nuclear-cloud.js; this is the ground sweep.
// Gameplay tuning for visuals, not a hydrocode.

const clamp01 = v => Math.max(0, Math.min(1, v));

// The table plan.C as meteor-field.js reads it, from the live SWEEP row.
function character(K) {
  return {
    height: K.head * 3, settleFine: K.settleFine, settleCoarse: K.settleCoarse, buoyancy: K.buoyancy,
    load: K.load, vorticity: K.turbulence * .11, cool: K.cool, deposit: K.deposit, frontLift: K.head * .3,
    life: K.life, spread: K.lobes / .22,
  };
}

export function nuclearVolumePlan(e, wind = { x: 0, z: 0 }) {
  const K = nuclearSweepOf(e), C = character(K);
  // Room for the surge to run past the heavy-damage reach on every side,
  // upwind included: the box is offset downwind by `lead` and grown by it,
  // so no bearing meets a wall before 1.3 reach (a wall there cut the sweep
  // into a square).
  const margin = e.reach * 1.3, w = Math.hypot(wind.x || 0, wind.z || 0);
  const lead = w > .5 ? e.reach * .15 : 0, L = 2 * (margin + lead), shift = w > .5 ? lead / w : 0;
  const rand = rng((e.seed ?? 0) ^ 0x6e7563);
  // A few rim bursts: the crater throws its own dust out in uneven tongues.
  const rim = [];
  for (let i = 0; i < 5; i++) rim.push({ angle: (i + .7 * rand()) / 5 * 2 * Math.PI, scale: .6 + .8 * rand() });
  return {
    e, K, C, L, H: C.height + (e.depth || 0) + 2, life: Math.min(C.life, e.lifetime ?? C.life),
    cx: e.x + (wind.x || 0) * shift, cz: e.z + (wind.z || 0) * shift,
    floor: -(e.depth || 0) - 2, hx: 1, hz: 0, skew: 0, rim, nuclear: true,
    energy: e.energy ?? impactEnergy(e),
  };
}

// Same record shape as meteorSourcesAt (offsets from ground zero, rates /s).
export function nuclearSourcesAt(plan, age, out) {
  const { e, K } = plan;
  // Live edits on the ?dev panel reach a running plan.
  Object.assign(plan.C, character(K));
  let n = 0;
  const put = (x, y, z, r, fine, coarse, heat, vx, vy, vz, char = 0) => {
    if (n >= MAX_SOURCES || !(r > 0)) return;
    const s = out[n++];
    s.x = x; s.y = y; s.z = z; s.r = r; s.fine = fine; s.coarse = coarse; s.heat = heat; s.char = char; s.vx = vx; s.vy = vy; s.vz = vz;
  };
  const foot = e.radius * K.feed;
  // The fireball's hot base: a buoyant bubble at once, carrying charred ground-zero soot.
  if (age < 4.5) {
    const k = Math.exp(-age * .72);
    put(0, e.radius * .6, 0, e.radius * 1.65, .42 * k, 0, K.inflow * 1.85 * k, 0, K.updraft * .8 * k, 0, .58 * K.dust * k);
  }
  // The stem foot: heated ground and the rising column keep lifting air,
  // scoured crater dust and dark charcoal soot with it. Its buoyancy is the afterwind's engine.
  const t = age - K.drawDelay * plan.energy.travel;
  if (t > 0 && t < K.drawLife) {
    const k = Math.min(1, t / 3) * Math.pow(1 - t / K.drawLife, .7);
    put(0, foot * .35, 0, foot, .9 * K.dust * k, .25 * K.dust * k, K.inflow * k, 0, K.updraft * k, 0, .78 * K.dust * k);
    put(0, foot * 1.1, 0, foot * .75, .3 * K.dust * k, 0, K.inflow * .6 * k, 0, K.updraft * 1.3 * k, 0, .36 * K.dust * k);
  }
  // Crater rim: excavated soil and scorched carbon tongues thrown out low in uneven lobes.
  if (age < 4.0) {
    const k = Math.sin(Math.PI * age / 4.0) * K.dust;
    for (const b of plan.rim) {
      const c = Math.cos(b.angle), s = Math.sin(b.angle), r = e.crater * .55;
      put(c * r, 4, s * r, e.crater * .36, 2.2 * k * b.scale, 3 * k * b.scale, 2.6 * k * b.scale,
        c * 30 * k * b.scale, 6 * k, s * 30 * k * b.scale, 1.45 * k * b.scale);
    }
  }
  return n;
}

// Ring forcing per voxel (as meteorRingsAt): the blast wind behind the
// front, pushing outward low down and scouring the street into the flow.
export function nuclearRingsAt(plan, age) {
  const { e, K, energy } = plan;
  const behind = age - energy.travel;
  const push = Math.exp(-Math.max(0, behind) / Math.max(.4, energy.duration * 2));
  const r = frontRadius(e, age);
  const front = age > 0 && behind < energy.duration * 8 ? {
    r: Math.min(r, e.reach * 1.1), w: Math.max(12, e.reach * .07),
    accel: K.surge * 1.6 * push, lift: plan.C.frontLift,
    scour: 18 * K.dust * push * (1 - .45 * clamp01(r / e.reach)),
  } : null;
  const ambient = clamp01((age - energy.travel) / (energy.duration * 5 + 4));
  return { landing: null, front, ambient, curtain: null };
}
