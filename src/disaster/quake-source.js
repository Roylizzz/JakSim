import { hash, rng } from './random.js';

// Three physical source models, not three animations. Every trigger draws a
// fresh set of initial conditions (magnitude, hypocentre, fault orientation,
// rupture geometry, slip distribution, aftershock sequence) from one seed, so
// a replayed seed rebuilds the same event and a new trigger a different one.
//
// Anchors: BPBD DKI Jakarta scenario magnitudes (M7.0 local faults, M7.8
// Sunda Strait intraslab, M8.9 Sunda Strait megathrust). Geometry relative
// to Jakarta (Java trench to the SSW, slab dipping north under the city) is
// a coarse tectonic estimate, not a Slab2 query: every source carries
// provenance 'estimated'.
//
// Scaling laws: Wells & Coppersmith (1994) for crustal faults, Strasser et
// al. (2010) for interface and intraslab ruptures, Hanks & Kanamori (1979)
// moment, Reasenberg & Jones (1989) aftershock productivity, Gutenberg-
// Richter magnitudes, Youngs et al. (2003) surface-rupture probability.

export const QUAKE_KINDS = Object.freeze({
  crustal: Object.freeze({
    label: 'Crustal', mw: [6.2, 7.2], depth: [4, 14], mu: 3.0e10, vs: 3.5, vp: 6.0, vr: .8,
    stress: [70, 190], q0: 180, eta: .45, b: 1, aftershock: -1.67,
    length: M => 10 ** (-2.44 + .59 * M), width: M => 10 ** (-1.01 + .32 * M), seismogenic: 18,
  }),
  megathrust: Object.freeze({
    label: 'Megathrust', mw: [8.0, 9.0], depth: [18, 36], mu: 4.0e10, vs: 3.7, vp: 6.6, vr: .7,
    stress: [30, 70], q0: 420, eta: .5, b: 1, aftershock: -1.9,
    length: M => 10 ** (-2.477 + .585 * M), width: M => 10 ** (-.882 + .351 * M), seismogenic: 55,
  }),
  // Intermediate-depth events are aftershock poor and stress-drop rich.
  intraslab: Object.freeze({
    label: 'Intraslab', mw: [7.0, 7.9], depth: [70, 165], mu: 5.0e10, vs: 4.4, vp: 7.8, vr: .8,
    stress: [180, 480], q0: 600, eta: .5, b: 1, aftershock: -2.4,
    length: M => 10 ** (-2.35 + .562 * M), width: M => 10 ** (-1.058 + .356 * M), seismogenic: 60,
  }),
});

export const moment = Mw => 10 ** (1.5 * Mw + 9.1); // N·m

// Truncated Gutenberg-Richter: small events are more likely than big ones.
export function grMagnitude(u, lo, hi, b = 1) {
  const beta = b * Math.LN10, a = Math.exp(-beta * lo), z = Math.exp(-beta * hi);
  return -Math.log(a - u * (a - z)) / beta;
}

const lerp = (a, b, t) => a + (b - a) * t;
const rad = d => d * Math.PI / 180;

// Youngs et al. (2003): probability that the rupture breaks the surface.
export const surfaceRuptureP = Mw => { const f = -12.51 + 2.053 * Mw; return 1 / (1 + Math.exp(-f)); };

// Slip along strike: one to three asperities on a base level, tapered to
// zero at both tips, scaled so the mean equals the moment-derived slip.
function slipProfile(random, n, mean) {
  const asp = [], count = 1 + Math.floor(random() * 3);
  for (let i = 0; i < count; i++) asp.push([.12 + .76 * random(), .07 + .16 * random(), .6 + .9 * random()]);
  const out = new Float32Array(n);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const s = (i + .5) / n;
    let v = .28;
    for (const [c, w, a] of asp) v += a * Math.exp(-(((s - c) / w) ** 2));
    v *= Math.sqrt(Math.sin(Math.PI * s));
    out[i] = v; sum += v;
  }
  for (let i = 0; i < n; i++) out[i] *= mean * n / sum;
  return { slip: out, asperities: asp.map(([c]) => c) };
}

// Place the source relative to the city. Crustal faults run through the
// picked point; the subduction sources sit where the plate geometry puts
// them, and the picked point is only where the viewer watches from.
function geometry(kind, spec, random, target, Mw) {
  const L = spec.length(Mw) * 1000, Wraw = spec.width(Mw) * 1000;
  let strike, dip, rake, ex, ez, depth, mechanism;
  if (kind === 'crustal') {
    // Baribis-Kendeng style E-W thrusts under south Jakarta, or a Cimandiri
    // style NE-SW strike-slip branch.
    if (random() < .7) {
      mechanism = 'reverse';
      strike = lerp(75, 115, random()) + (random() < .5 ? 180 : 0);
      dip = lerp(32, 60, random()); rake = lerp(75, 110, random());
    } else {
      mechanism = 'strike-slip';
      strike = lerp(25, 65, random()) + (random() < .5 ? 180 : 0);
      dip = lerp(76, 90, random()); rake = random() < .5 ? lerp(-15, 15, random()) : lerp(165, 195, random());
    }
    ex = target.x; ez = target.z;
    depth = lerp(spec.depth[0], spec.depth[1], random()) * 1000;
  } else if (kind === 'megathrust') {
    mechanism = 'thrust';
    const az = rad(lerp(195, 232, random())), dist = lerp(215, 320, random()) * 1000;
    ex = target.x + Math.sin(az) * dist; ez = target.z - Math.cos(az) * dist;
    strike = lerp(282, 302, random()); dip = lerp(9, 16, random()); rake = lerp(80, 100, random());
    depth = lerp(spec.depth[0], spec.depth[1], random()) * 1000;
  } else {
    mechanism = random() < .65 ? 'normal' : 'reverse';
    const az = rad(lerp(175, 250, random())), dist = lerp(35, 150, random());
    ex = target.x + Math.sin(az) * dist * 1000; ez = target.z - Math.cos(az) * dist * 1000;
    // Deeper the closer it lies to the city: the slab dips north.
    depth = Math.min(spec.depth[1], Math.max(spec.depth[0], 175 - .62 * dist + lerp(-14, 14, random()))) * 1000;
    strike = lerp(270, 310, random()); dip = lerp(35, 70, random());
    rake = mechanism === 'normal' ? lerp(-110, -70, random()) : lerp(70, 110, random());
  }
  const W = Math.min(Wraw, spec.seismogenic * 1000 / Math.sin(rad(dip)));
  return { L, W, strike, dip, rake, ex, ez, depth, mechanism };
}

// Reasenberg-Jones rate: 10^(a + b(Mm - M)) (t + c)^-p per day.
function aftershocks(kind, spec, random, main) {
  const p = 1.08, c = .05, T = 3, t0 = .004, b = .91;
  const integral = ((t0 + c) ** (1 - p) - (T + c) ** (1 - p)) / (p - 1);
  let mmin = Math.max(4.4, main.Mw - 3.2), N = 0;
  for (;;) {
    N = 10 ** (spec.aftershock + b * (main.Mw - mmin)) * integral;
    if (N <= 18 || mmin > main.Mw - 1.3) break;
    mmin += .1;
  }
  const count = Math.min(18, Math.floor(N) + (random() < N % 1 ? 1 : 0));
  const list = [], along = [Math.sin(rad(main.strike)), -Math.cos(rad(main.strike))];
  for (let i = 0; i < count; i++) {
    // Inverse CDF of the Omori-Utsu decay between t0 and T days.
    const u = random(), a = (t0 + c) ** (1 - p), z = (T + c) ** (1 - p);
    const days = (a - u * (a - z)) ** (1 / (1 - p)) - c;
    const Mw = Math.min(main.Mw - .6, grMagnitude(random(), mmin, main.Mw - .6, b));
    const s = (random() - .5) * main.L * .9, n = (random() - .5) * main.W * .5 * Math.cos(rad(main.dip));
    list.push({ days, Mw, x: main.cx + along[0] * s - along[1] * n, z: main.cz + along[1] * s + along[0] * n,
      depth: Math.max(2000, main.depth + (random() - .5) * main.W * .4 * Math.sin(rad(main.dip))), seed: (random() * 4294967296) >>> 0 });
  }
  list.sort((a, b) => a.days - b.days);
  return { list, mmin, expected: N, window: T };
}

// Compress three days of aftershocks onto the sim clock, preserving the
// Omori clustering: log time, so the early burst stays dense.
export function aftershockClock(days, start, span, window = 3, c = .05) {
  return start + span * Math.log1p(days / c) / Math.log1p(window / c);
}

export function generateQuake(kind, target, seed) {
  const spec = QUAKE_KINDS[kind];
  if (!spec) throw new Error(`unknown quake kind ${kind}`);
  const random = rng(seed >>> 0 || hash(kind));
  const Mw = grMagnitude(random(), spec.mw[0], spec.mw[1], spec.b);
  const g = geometry(kind, spec, random, target, Mw);
  const M0 = moment(Mw), mean = M0 / (spec.mu * g.L * g.W);
  const N = 24, { slip, asperities } = slipProfile(random, N, mean);
  // Hypocentre position along strike; a tip start ruptures unilaterally.
  const h = random() < .45 ? (random() < .5 ? .08 + .12 * random() : .8 + .12 * random()) : .3 + .4 * random();
  const sx = Math.sin(rad(g.strike)), sz = -Math.cos(rad(g.strike));
  const top = kind === 'crustal' ? Math.max(0, g.depth - .55 * g.W * Math.sin(rad(g.dip))) : g.depth - .4 * g.W * Math.sin(rad(g.dip));
  // Local crustal earthquakes in the city-sim sandbox always break through to the
  // surface so every Crustal trigger carves a dramatic, non-dud fault rupture.
  const surface = kind === 'crustal' ? 1 : 0;
  const topD = surface ? 0 : Math.max(0, top);
  // Down-dip side is to the right of strike (Aki-Richards).
  const dipX = -sz, dipZ = sx;
  // A crustal fault runs its top edge through the picked point; its
  // hypocentre lies down-dip, so the epicentre sits on the hanging wall.
  const shift = (g.depth - topD) / Math.tan(rad(Math.min(89.5, g.dip)));
  if (kind === 'crustal') { g.ex += dipX * shift; g.ez += dipZ * shift; }
  // Top-edge ends: the hypocentre sits at fraction h of the length.
  const ox = g.ex - dipX * shift, oz = g.ez - dipZ * shift;
  const ax = ox - sx * g.L * h, az = oz - sz * g.L * h;
  const bx = ax + sx * g.L, bz = az + sz * g.L;
  const stress = lerp(spec.stress[0], spec.stress[1], random());
  const vr = spec.vr * spec.vs * 1000;
  const mid = g.W / 2 * Math.cos(rad(g.dip));
  const main = { cx: (ax + bx) / 2 + dipX * mid, cz: (az + bz) / 2 + dipZ * mid, Mw, strike: g.strike, dip: g.dip, L: g.L, W: g.W, depth: g.depth };
  const after = aftershocks(kind, spec, random, main);
  return {
    kind, label: spec.label, seed: seed >>> 0, provenance: 'estimated', Mw, M0, mechanism: g.mechanism,
    strike: g.strike, dip: g.dip, rake: g.rake,
    hypo: { x: g.ex, z: g.ez, depth: g.depth }, along: h,
    fault: { ax, az, bx, bz, L: g.L, W: g.W, top: topD, dipX, dipZ, sx, sz },
    slip, meanSlip: mean, asperities, stress, vr,
    vs: spec.vs * 1000, vp: spec.vp * 1000, q0: spec.q0, eta: spec.eta,
    // Up to the farther tip, at the rupture velocity, plus rise time.
    rupture: Math.max(h, 1 - h) * g.L / vr + 1 + .4 * (Mw - 6),
    surface, aftershocks: after,
  };
}

// Slip at fraction s along strike (linear between bins).
export function slipAt(q, s) {
  const n = q.slip.length, f = Math.min(n - 1, Math.max(0, s * n - .5)), i = Math.floor(f), t = f - i;
  return q.slip[i] * (1 - t) + q.slip[Math.min(n - 1, i + 1)] * t;
}

// Closest distance from (x, z, at the surface) to the rupture plane, metres.
// The plane is the fault rectangle from its top edge down-dip by W.
export function ruptureDistance(q, x, z) {
  const f = q.fault, cd = Math.cos(rad(q.dip)), sd = Math.sin(rad(q.dip));
  const dx = x - f.ax, dz = z - f.az;
  const s = Math.min(f.L, Math.max(0, dx * f.sx + dz * f.sz));
  const n = dx * f.dipX + dz * f.dipZ;
  // Position across the dipping plane: w = 0 at the top edge.
  const w = Math.min(q.fault.W, Math.max(0, n * cd - f.top * sd));
  const px = w * cd, py = f.top + w * sd;
  const along = dx * f.sx + dz * f.sz - s;
  return Math.hypot(along, n - px, py);
}
