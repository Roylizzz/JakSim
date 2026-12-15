import { saAt } from './quake-motion.js';

// Earthquake damage grammar per JakSim building class. Capacity follows the
// HAZUS-MH damage-state drift thresholds (slight, moderate, extensive,
// complete) per model building type, turned into spectral-displacement
// medians with the roof height (Sd = drift · alpha2 · H), lognormal
// fragility, ASCE 7 approximate periods and the ASCE 41 inelastic
// displacement ratio for short-period buildings. OSM carries no structural
// system, so the class is inferred from the archetype, height and use:
// a gameplay inventory, not a calibrated Jakarta exposure model.
// collapse: share of 'complete' that actually collapses. HAZUS values for
// engineered frames; raised (estimate) for non-engineered masonry, confined
// masonry and ruko, after the house losses of Palu 2018 and Cianjur 2022.

export const QUAKE_CLASSES = Object.freeze({
  // Unreinforced masonry: heritage, kampung. Walls go out of plane first.
  urm: { drift: [.0024, .0048, .012, .028], beta: .95, ct: [.0488, .75], yieldG: .2, collapse: .5, grammar: 'walls' },
  // Jakarta rumah tembok: brick with practical columns (confined masonry).
  cm: { drift: [.003, .0065, .016, .038], beta: .9, ct: [.0488, .75], yieldG: .22, collapse: .4, grammar: 'walls' },
  // Ruko and low RC frames with brick infill: open shopfront soft storey.
  c3: { drift: [.0032, .0061, .0158, .04], beta: .9, ct: [.0466, .9], yieldG: .15, collapse: .4, grammar: 'soft' },
  // RC moment frame (offices, hotels without a core wall).
  c1: { drift: [.005, .01, .03, .08], beta: .8, ct: [.0466, .9], yieldG: .1, collapse: .08, grammar: 'midstorey' },
  // RC shear wall / core-wall high-rise and residential slabs.
  c2: { drift: [.004, .01, .03, .08], beta: .75, ct: [.0488, .75], yieldG: .12, collapse: .06, grammar: 'midstorey' },
  // Steel frame behind curtain wall: glass goes first.
  s1: { drift: [.006, .012, .03, .08], beta: .75, ct: [.0724, .8], yieldG: .08, collapse: .05, grammar: 'glass' },
  // Long-span halls (malls, stations, warehouses): roofs unseat.
  pc1: { drift: [.004, .0064, .016, .04], beta: .85, ct: [.0488, .75], yieldG: .15, collapse: .2, grammar: 'roof' },
  // Light canopies on posts: they rack, rarely fall.
  light: { drift: [.006, .012, .03, .07], beta: .8, ct: [.0724, .8], yieldG: .25, collapse: .05, grammar: 'fold' },
});

export function quakeClass(arch, profile, height) {
  const kind = arch?.kind;
  if (kind === 'plaza') return null;
  if (kind === 'canopy') return 'light';
  if (kind === 'heritage') return 'urm';
  if (kind === 'curtain') return 's1';
  if (kind === 'tower') return 'c2';
  if (kind === 'slab') return 'c2';
  if (kind === 'longspan') return 'pc1';
  if (kind === 'frame') return 'c3';
  if (kind === 'monument' || kind === 'statue') return 'c2';
  if (kind === 'dome' || kind === 'civic') return height > 24 ? 'c1' : 'c3';
  if (profile.material === 'timber') return 'light';
  if (profile.material === 'steel') return height > 20 ? 's1' : 'pc1';
  if (profile.material === 'masonry') return height > 9 ? 'urm' : 'cm';
  if (profile.facing === 'glass') return 's1';
  if (height < 15) return 'c3';
  return height > 45 ? 'c2' : 'c1';
}

export const naturalPeriod = (cls, H) => Math.max(.08, QUAKE_CLASSES[cls].ct[0] * Math.max(3, H) ** QUAKE_CLASSES[cls].ct[1]);

const erf = x => {
  const t = 1 / (1 + .3275911 * Math.abs(x));
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-x * x);
  return x >= 0 ? y : -y;
};
export const normalCdf = x => .5 * (1 + erf(x / Math.SQRT2));

// Spectral displacement demand (m) at the building's period, with the
// inelastic ratio C1 = 1 + (R - 1) / (a T²) (ASCE 41, soft site a = 60)
// and a duration factor: long shaking spends more cycles past yield.
export function demand(cls, H, motion) {
  const c = QUAKE_CLASSES[cls], T = naturalPeriod(cls, H);
  const sa = saAt(motion.sa, T);
  const sd = sa * 9.81 * T * T / (4 * Math.PI * Math.PI);
  const R = Math.max(1, sa / c.yieldG);
  const C1 = Math.min(2.6, 1 + (R - 1) / (60 * T * T));
  const dur = Math.min(1.35, Math.max(.85, (motion.td / 15) ** .12));
  return { T, sa, sd: sd * C1 * dur };
}

// Probability of reaching or exceeding each damage state.
export function fragility(cls, H, sd, prior = 0) {
  const c = QUAKE_CLASSES[cls], floors = Math.max(1, H / 3.4);
  const alpha = floors <= 3 ? .75 : floors <= 7 ? .65 : .6;
  // A frame already cracked by the main shock has less left for the aftershock.
  const degrade = Math.max(.55, 1 - .14 * prior);
  return c.drift.map(d => normalCdf(Math.log(sd / (d * alpha * H * degrade)) / c.beta));
}

// One deterministic draw per building per event keeps the states nested.
export function sampleState(p, u) {
  let s = 0;
  for (let i = 0; i < 4; i++) if (u < p[i]) s = i + 1;
  return s;
}
