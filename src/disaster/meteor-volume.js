import { frontRadius, impactEnergy } from './energy.js';
import { NUCLEAR_CLOUD, NUCLEAR_CLOUD_DEFAULTS, NUCLEAR_PROFILE_DEFAULTS, NUCLEAR_PROFILES,
  NUCLEAR_SWEEP, NUCLEAR_SWEEP_DEFAULTS } from './nuclear-tuning.js';
import { curtainBase, curtainReach, curtainSpan } from './meteor-dust.js';
import { rng } from './random.js';
import { DUST_MATERIAL, DUST_MATERIAL_DEFAULTS, isHexColour, materialKind } from './dust-material.js';
import { PROFILE_DEFAULTS, PROFILES } from './meteor.js';

// Source choreography for the meteor dust volume (meteor-field.js runs the
// fluid). A meteor throws surface material: it is excavated, flies as a
// ballistic curtain, lands, and the landing plus the blast wind raise a
// density current that rolls out, lofts its fines and leaves on the wind.
// Each size is its own event, set by what it injects and when, not by a
// scale factor on one recipe:
//   kecil    a brief sharp excavation, a low grit-heavy surge, little heat:
//            the ground reappears within ~20 s.
//   besar    a longer excavation, a broad curtain, several hot lobes round
//            the rim that rise as separate thermals over a thick front.
//   raksasa  a sustained excavation column, many lobes, and a second surge
//            when the curtain collapses back: layered, long-lived.
// Crater smoke is not in this volume: the sprite vents in effects.js draw it
// from impact on, as they always did. (No opening dome and no crater vent in
// the fluid: both removed on Alex's call, 2026-12-16.)
// Gameplay tuning for visuals, not a hydrocode.

const clamp01 = v => Math.max(0, Math.min(1, v));
export const MAX_SOURCES = 8;

// buoyancy 0 for every size: no heat-driven rising head (removed on Alex's
// call, 2026-12-16).
const DEFAULTS = Object.freeze({
  kecil: Object.freeze({
    height: 90, excavate: .35, heat: 1.6, fine: 1.4, coarse: 3.2, lobes: 0, lobeHeat: 0, column: 0,
    surge2: false, settleFine: .3, settleCoarse: 3.2, deposit: 2.4, buoyancy: 0, load: 3.2, vorticity: .32,
    cool: 4, life: 24, frontLift: 6, scour: 6.4,
    curtainDust: 1.85,
  }),
  // besar: Alex's tuning from the ?dev panel (2026-12-16).
  besar: Object.freeze({
    height: 195, excavate: .9, heat: 10.9, fine: 1.75, coarse: 2.2, lobes: 5, lobeHeat: 7.9, column: 7,
    surge2: false, settleFine: .35, settleCoarse: 2.3, deposit: 1.6, buoyancy: 0, load: 4.2, vorticity: .79,
    cool: 16, life: 97, frontLift: 17, scour: 10.9,
    curtainDust: 1.85,
  }),
  raksasa: Object.freeze({
    height: 420, excavate: 2.6, heat: 5.5, fine: 2.2, coarse: 2.2, lobes: 7, lobeHeat: 3.2, column: 14,
    surge2: true, settleFine: .08, settleCoarse: 1.8, deposit: 1.1, buoyancy: 0, load: 2.2, vorticity: .7,
    cool: 24, life: 80, frontLift: 24, scour: 4.8,
    curtainDust: 1.85,
  }),
});
// The live table: a mutable copy of the defaults, edited by the ?dev meteor
// panel (src/ui/meteor-dev.js). A running volume reads its plan.C every
// substep, so an edit shows on the cloud already in the air.
const TUNING = Object.fromEntries(Object.entries(DEFAULTS).map(([k, v]) => [k, { ...v }]));
export const METEOR_DEFAULTS = DEFAULTS;
export const meteorTuning = () => TUNING;
export const characterOf = e => TUNING[e.size] ?? TUNING.besar;

// Render-side look, read by meteor-field.js into uMeteorLook each frame:
// opacity scales extinction, bright the
// dust albedo, detail the sub-voxel erosion noise.
// dither and steps are the raymarch: per-pixel step jitter (seen as grain:
// this pass runs after any TAA, and TAA is off by default) and a multiplier
// on the step count.
// curtain, jet and trail scale the shader-drawn ejecta curtain (the ballistic
// cone that rises and falls back), the contact vapour jet, and the entry
// trail. 0 removes each. Alex, 2026-12-16, every size: drawn cone .7, and
// curtainDust 1.85 puts more of the wall in the fluid.
export const LOOK_DEFAULTS = Object.freeze({ opacity: .38, bright: 1.6, detail: 1.3, dither: 1, steps: 1,
  curtain: .7, jet: 1, trail: 1 });
export const METEOR_LOOK = { ...LOOK_DEFAULTS };

// One value, checked against the defaults: unknown keys, wrong types and
// non-finite numbers are refused, so a pasted settings file cannot put NaN
// into the solver.
// A size key resolves to the dust character first, then the impact profile
// (crater, reach, power...) in meteor.js; the two never share a key.
// Nuclear sizes (localized, regional) resolve to the cloud table, then their
// event profile (nuclear-tuning.js).
function slot(size, key) {
  if (size === 'look') return Object.hasOwn(LOOK_DEFAULTS, key) ? [LOOK_DEFAULTS, METEOR_LOOK] : null;
  if (NUCLEAR_CLOUD_DEFAULTS[size] && Object.hasOwn(NUCLEAR_CLOUD_DEFAULTS[size], key)) return [NUCLEAR_CLOUD_DEFAULTS[size], NUCLEAR_CLOUD[size]];
  if (NUCLEAR_SWEEP_DEFAULTS[size] && Object.hasOwn(NUCLEAR_SWEEP_DEFAULTS[size], key)) return [NUCLEAR_SWEEP_DEFAULTS[size], NUCLEAR_SWEEP[size]];
  if (NUCLEAR_PROFILE_DEFAULTS[size] && Object.hasOwn(NUCLEAR_PROFILE_DEFAULTS[size], key)) return [NUCLEAR_PROFILE_DEFAULTS[size], NUCLEAR_PROFILES[size]];
  if (DEFAULTS[size] && Object.hasOwn(DEFAULTS[size], key)) return [DEFAULTS[size], TUNING[size]];
  if (PROFILE_DEFAULTS[size] && Object.hasOwn(PROFILE_DEFAULTS[size], key)) return [PROFILE_DEFAULTS[size], PROFILES[size]];
  // The colour preset is per disaster: any meteor size edits the meteor's.
  const mk = materialKind(size);
  if (mk && Object.hasOwn(DUST_MATERIAL_DEFAULTS[mk], key)) return [DUST_MATERIAL_DEFAULTS[mk], DUST_MATERIAL[mk]];
  return null;
}
export const meteorTuningValue = (size, key) => { const s = slot(size, key); return s ? [s[1][key], s[0][key]] : null; };
// What kind of event a profile is, not a value to tune.
const IDENTITY = new Set(['nuclear', 'regional', 'quake', 'kind']);
export function setMeteorTuning(size, key, value) {
  const s = IDENTITY.has(key) ? null : slot(size, key);
  if (!s) return false;
  const [base, live] = s;
  if (typeof base[key] === 'boolean') { if (typeof value !== 'boolean') return false; live[key] = value; return true; }
  if (typeof base[key] === 'string') { if (!isHexColour(value)) return false; live[key] = value.toLowerCase(); return true; }
  const v = Number(value);
  if (!Number.isFinite(v) || v < 0) return false;
  live[key] = v;
  return true;
}
export function resetMeteorTuning(size) {
  for (const k of size ? [size] : [...Object.keys(DEFAULTS), ...Object.keys(NUCLEAR_CLOUD_DEFAULTS), 'look']) {
    if (k === 'look') Object.assign(METEOR_LOOK, LOOK_DEFAULTS);
    else if (NUCLEAR_CLOUD_DEFAULTS[k]) { Object.assign(NUCLEAR_CLOUD[k], NUCLEAR_CLOUD_DEFAULTS[k]);
      Object.assign(NUCLEAR_SWEEP[k], NUCLEAR_SWEEP_DEFAULTS[k]); Object.assign(NUCLEAR_PROFILES[k], NUCLEAR_PROFILE_DEFAULTS[k]); }
    else if (DEFAULTS[k]) { Object.assign(TUNING[k], DEFAULTS[k]); Object.assign(PROFILES[k], PROFILE_DEFAULTS[k]); }
    const mk = materialKind(k);
    if (mk) Object.assign(DUST_MATERIAL[mk], DUST_MATERIAL_DEFAULTS[mk]);
  }
}
// Only what differs from the defaults: the settings file to hand back.
export function meteorTuningDiff() {
  const out = {};
  const tables = [...Object.keys(DEFAULTS).flatMap(size => [[size, DEFAULTS[size], TUNING[size]], [size, PROFILE_DEFAULTS[size], PROFILES[size]]]),
    ...Object.keys(NUCLEAR_CLOUD_DEFAULTS).flatMap(size => [[size, NUCLEAR_CLOUD_DEFAULTS[size], NUCLEAR_CLOUD[size]],
      [size, NUCLEAR_SWEEP_DEFAULTS[size], NUCLEAR_SWEEP[size]], [size, NUCLEAR_PROFILE_DEFAULTS[size], NUCLEAR_PROFILES[size]]]),
    ['look', LOOK_DEFAULTS, METEOR_LOOK],
    // Per disaster, filed under one size of each (applying it sets the preset).
    ['besar', DUST_MATERIAL_DEFAULTS.meteor, DUST_MATERIAL.meteor],
    ['localized', DUST_MATERIAL_DEFAULTS.nuclear, DUST_MATERIAL.nuclear]];
  for (const [size, base, live] of tables) {
    if (!base) continue;
    for (const k of Object.keys(base)) if (live[k] !== base[k]) (out[size] ??= {})[k] = live[k];
  }
  return out;
}
// Applies a settings object ({ besar: { scour: 9 }, look: {...} });
// returns how many values were taken and which were refused.
export function applyMeteorTuning(settings) {
  let applied = 0;
  const refused = [];
  if (!settings || typeof settings !== 'object') return { applied, refused: ['(not an object)'] };
  for (const [size, values] of Object.entries(settings)) {
    if (!values || typeof values !== 'object') { refused.push(size); continue; }
    for (const [k, v] of Object.entries(values)) setMeteorTuning(size, k, v) ? applied++ : refused.push(`${size}.${k}`);
  }
  return { applied, refused };
}

// Domain: a box around the impact, offset downwind so the leaving cloud
// stays in it longer. Horizontal size covers the blast reach with margin;
// the floor sits below the crater floor so the bowl is inside.
export function meteorVolumePlan(e, wind = { x: 0, z: 0 }) {
  const C = characterOf(e);
  const L = e.reach * 2.8, w = Math.hypot(wind.x || 0, wind.z || 0);
  const shift = w > .5 ? .15 * L / w : 0;
  const rand = rng((e.seed ?? 0) ^ 0x5d1c3);
  const hv = Math.hypot(e.vx || 0, e.vz || 0), v3 = Math.hypot(e.vx || 0, e.vy || 0, e.vz || 0);
  const skew = v3 > 0 ? Math.min(1, hv / v3) : 0;
  const hx = hv > 1e-3 ? e.vx / hv : 1, hz = hv > 1e-3 ? e.vz / hv : 0;
  // Rim lobes: biased downrange on an oblique strike, never uprange of it.
  const lobes = [];
  for (let i = 0; i < C.lobes; i++) {
    // Spread round the rim, narrowed toward downrange as the strike grazes:
    // the uprange arc (the forbidden zone) gets none.
    const arc = Math.PI * (1 - skew / 3);
    const a = Math.atan2(hz, hx) - arc + (i + .5 * rand()) / C.lobes * 2 * arc;
    lobes.push({ angle: a, r: e.crater * (.55 + .35 * rand()), start: .5 + 3 * rand() * (C.lobes > 4 ? 2 : 1),
      span: 4 + 6 * rand(), scale: .7 + .6 * rand() });
  }
  return {
    e, C, L, H: C.height + (e.depth || 0) + 2, life: C.life,
    cx: e.x + (wind.x || 0) * shift, cz: e.z + (wind.z || 0) * shift,
    floor: -(e.depth || 0) - 2,
    hx, hz, skew, lobes, span: curtainSpan(e), reachK: curtainReach(e),
    energy: e.energy ?? impactEnergy(e),
  };
}

// Sources live at `age`. Writes into `out` (an array of MAX_SOURCES records
// {x, y, z, r, fine, coarse, heat, vx, vy, vz}, world offsets from the
// impact) and returns how many are active. Rates are per second.
export function meteorSourcesAt(plan, age, out) {
  const { e, C } = plan;
  let n = 0;
  const put = (x, y, z, r, fine, coarse, heat, vx, vy, vz) => {
    if (n >= MAX_SOURCES || !(r > 0)) return;
    const s = out[n++];
    s.x = x; s.y = y; s.z = z; s.r = r; s.fine = fine; s.coarse = coarse; s.heat = heat; s.vx = vx; s.vy = vy; s.vz = vz;
  };
  // Excavation: a hot, grit-laden jet out of the opening bowl, thrown up
  // and downrange, strongest at once and tapering off.
  if (age < C.excavate) {
    const k = Math.pow(1 - age / C.excavate, .6);
    const up = Math.sqrt(9.81 * e.crater) * 1.2;
    put(0, e.crater * .1, 0, e.crater * .45, C.fine * k * 2, C.coarse * k * 3, C.heat * k,
      plan.hx * plan.skew * up * .6, up * .55, plan.hz * plan.skew * up * .6);
  }
  // Sustained excavation column (giant only): the bowl keeps venting heat
  // and fines, which rise as one buoyant column.
  if (C.column && age >= C.excavate && age < C.column) {
    const k = 1 - (age - C.excavate) / (C.column - C.excavate);
    put(0, e.crater * .15, 0, e.crater * .4, C.fine * .9 * k, C.coarse * .25 * k, C.heat * .7 * k, 0, 6 * k, 0);
  }
  // Rim lobes rise as separate thermals: irregular lofted clouds.
  for (const lobe of plan.lobes) {
    const t = age - lobe.start;
    if (t < 0 || t > lobe.span) continue;
    const k = Math.sin(Math.PI * t / lobe.span) * lobe.scale;
    put(Math.cos(lobe.angle) * lobe.r, 2, Math.sin(lobe.angle) * lobe.r, e.crater * .28,
      C.fine * .7 * k, C.coarse * .15 * k, C.lobeHeat * k, 0, 4 * k, 0);
  }
  // Curtain collapse (giant): material falling back round the far edge of
  // the curtain sets off a second outward surge.
  if (C.surge2 && age > plan.span && age < plan.span + 3) {
    const k = Math.sin(Math.PI * (age - plan.span) / 3);
    const r = curtainBase(e, plan.span) * .8;
    for (let i = 0; i < 2; i++) {
      const a = Math.atan2(plan.hz, plan.hx) + i * Math.PI;
      put(Math.cos(a) * r, 3, Math.sin(a) * r, e.crater * .9, C.fine * 1.2 * k, C.coarse * 1.5 * k, 0,
        Math.cos(a) * 14 * k, -2 * k, Math.sin(a) * 14 * k);
    }
  }
  return n;
}

// Ring sources computed per voxel in the shader, for this instant:
//   landing  ejecta coming down at the curtain foot (meteor-dust.js);
//   front    the blast wind behind the shock, pushing air outward low down
//            and scouring street grit and soil up into the passing flow:
//            the bulk of the ground sweep, raised where the front is.
export function meteorRingsAt(plan, age) {
  const { e, C, energy } = plan;
  const flying = age < plan.span;
  const landing = flying ? {
    r: curtainBase(e, age), w: Math.max(4, e.crater * .22),
    fine: C.fine * 2.8 / plan.span, coarse: C.coarse * 4.8 / plan.span,
  } : null;
  const behind = age - energy.travel;
  const push = Math.exp(-Math.max(0, behind) / Math.max(.4, energy.duration * 1.5));
  const front = age > 0 && behind < energy.duration * 6 ? {
    r: Math.min(frontRadius(e, age), e.reach), w: Math.max(6, e.reach * .08),
    accel: (40 + 30 * energy.s) * energy.peak * push, lift: C.frontLift,
    scour: C.scour * push * (1 - .6 * clamp01(frontRadius(e, age) / e.reach)),
  } : null;
  // Ambient wind takes over as the blast wind dies.
  const ambient = clamp01((age - energy.travel) / (energy.duration * 4 + 2));
  // The ejecta curtain in flight: the same ballistic cone src/post/meteor-field.js
  // draws (base at the curtain foot, flaring out, rising then falling back),
  // here as dust put into the fluid along its wall. Born in the fluid, the
  // curtain drifts, shears and thins in the wind like the rest of the sweep;
  // the shader cone only carries the bright early sheet and hands over.
  let curtain = null;
  const u = clamp01(age / plan.span);
  if (age > 0 && u < .92 && C.curtainDust > 0) {
    const sK = clamp01((e.crater - 19) / 83);
    const k = C.curtainDust * Math.sin(Math.PI * Math.min(1, u / .92)) ** .5;
    curtain = {
      base: curtainBase(e, age),
      h: Math.max(4, e.crater * (1.25 + 1.15 * sK) * Math.sin(Math.min(1, u * 1.18) * Math.PI)),
      slope: .88 + .26 * u,
      w: Math.max(3.6, e.crater * (.13 + .11 * u)),
      lip: e.crater * (.2 + .38 * u),
      fine: C.fine * 1.4 * k / plan.span, coarse: C.coarse * 1.8 * k / plan.span,
    };
  }
  return { landing, front, ambient, curtain };
}

