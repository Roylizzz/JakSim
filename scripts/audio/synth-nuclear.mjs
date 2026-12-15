// Offline renderer for the surface-burst score: deterministic physical-model
// synthesis, no recordings. Writes public/audio/nuclear/*.mp3 + manifest.json.
//
//   node scripts/audio/synth-nuclear.mjs            render + encode (needs ffmpeg)
//
// Enveloping layers are first-order ambisonics (ACN/SN3D: W Y Z X) in a
// ground-zero frame: +X toward ground zero, +Y to its left, +Z up. The runtime
// rotates them to the listener's bearing and decodes them to virtual HRTF
// speakers, so the field turns with the camera. Point sources (the direct
// crack, the fireball) stay mono for the runtime HRTF panner. Tinnitus is
// head-locked stereo.
//
// What the score follows (sources in public/audio/CREDITS.md):
//   - the flash is silent; the ground wave and the air shock arrive later;
//   - close in, a Friedlander pulse (instant rise, decay through a negative
//     phase), then the blast wind, the reversal, and threshold-shift ringing;
//   - far out, no sharp crack: a dull report and rolling thunder;
//   - durations scale with the sim's own positive phase (impactEnergy), the
//     same cube-root logic as blast scaling, so Class II is longer and lower.

import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { impactEnergy } from '../../src/disaster/energy.js';
import { DISASTERS } from '../../src/disaster/simulation.js';

const TAU = 2 * Math.PI;
const D2R = Math.PI / 180;

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
const between = (r, a, b) => a + (b - a) * r();

// ---- DSP ------------------------------------------------------------------
// Spectral density fixed to the 32 kHz render, so a filtered band keeps its
// level at any rate (tests render low).
function white(r, n, rate) {
  const g = Math.sqrt(rate / 32000), x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = (r() * 2 - 1) * g;
  return x;
}
function lp1(x, hz, rate) {
  const a = 1 - Math.exp(-TAU * hz / rate), y = new Float32Array(x.length);
  let s = 0;
  for (let i = 0; i < x.length; i++) y[i] = s += a * (x[i] - s);
  return y;
}
function hp1(x, hz, rate) { const l = lp1(x, hz, rate); for (let i = 0; i < x.length; i++) l[i] = x[i] - l[i]; return l; }
// Topology-preserving state-variable filter; f may be a function of time (s).
// The band-pass is normalised to unity gain at the centre.
function svf(x, f, q, mode, rate) {
  const y = new Float32Array(x.length), k = 1 / q, fn = typeof f === 'function';
  let ic1 = 0, ic2 = 0, a1 = 0, a2 = 0, a3 = 0;
  const coef = hz => {
    const g = Math.tan(Math.PI * Math.min(Math.max(hz, 5), rate * .45) / rate);
    a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2;
  };
  if (!fn) coef(f);
  for (let i = 0; i < x.length; i++) {
    if (fn && !(i & 15)) coef(f(i / rate));
    const v3 = x[i] - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
    y[i] = mode === 'lp' ? v2 : mode === 'bp' ? k * v1 : x[i] - k * v1 - v2;
  }
  return y;
}
// Smooth random control signal in [-1, 1] with features near hz.
function wander(r, n, hz, rate) {
  const step = Math.max(1, Math.round(rate / hz)), pts = Math.ceil(n / step) + 2;
  const p = Array.from({ length: pts }, () => r() * 2 - 1), y = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const u = i / step, j = Math.floor(u), f = (1 - Math.cos(Math.PI * (u - j))) / 2;
    y[i] = p[j] * (1 - f) + p[j + 1] * f;
  }
  return y;
}
const map = (x, fn) => { for (let i = 0; i < x.length; i++) x[i] = fn(x[i], i); return x; };
function mixInto(dst, src, at, gain = 1) {
  for (let i = 0; i < src.length && at + i < dst.length; i++) if (at + i >= 0) dst[at + i] += src[i] * gain;
}

// ---- first-order ambisonic field ------------------------------------------
function field(n) { return { n, W: new Float32Array(n), Y: new Float32Array(n), Z: new Float32Array(n), X: new Float32Array(n) }; }
// Place a mono signal at a direction (degrees: az 0 toward ground zero, +90
// left, 180 behind; el up). dir may be [az, el] or a function of progress 0..1.
function emit(F, sig, at, dir, gain = 1) {
  const fn = typeof dir === 'function';
  let cx = 0, cy = 0, cz = 0;
  const set = ([az, el]) => {
    const ce = Math.cos(el * D2R);
    cx = Math.cos(az * D2R) * ce; cy = Math.sin(az * D2R) * ce; cz = Math.sin(el * D2R);
  };
  if (!fn) set(dir);
  for (let i = 0; i < sig.length; i++) {
    const j = at + i;
    if (j < 0) continue;
    if (j >= F.n) break;
    if (fn && !(i & 63)) set(dir(i / sig.length));
    const s = sig[i] * gain;
    F.W[j] += s; F.X[j] += s * cx; F.Y[j] += s * cy; F.Z[j] += s * cz;
  }
}

// ---- grains -----------------------------------------------------------------
const G = {
  glass(r, rate) {
    const n = Math.round(between(r, .04, .16) * rate), x = hp1(white(r, n, rate), 2600, rate);
    const f1 = between(r, 2300, 6800), f2 = f1 * between(r, 1.37, 2.2), tau = between(r, .02, .09);
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      x[i] = x[i] * Math.exp(-t / .01) + .55 * Math.exp(-t / tau) * (Math.sin(TAU * f1 * t) + .6 * Math.sin(TAU * f2 * t));
    }
    return x;
  },
  rattle(r, rate) {
    const n = Math.round(between(r, .012, .045) * rate);
    const x = svf(white(r, n, rate), between(r, 500, 4200), between(r, 5, 14), 'bp', rate);
    return map(x, (v, i) => v * Math.sin(Math.PI * i / n) * 6);
  },
  clang(r, rate) {
    const n = Math.round(between(r, .3, .9) * rate), f0 = between(r, 180, 820), x = new Float32Array(n);
    const ratios = [1, 2.76, 5.4, 8.93], taus = ratios.map(() => between(r, .08, .5));
    const hit = lp1(white(r, 400, rate), 3000, rate);
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      let s = i < hit.length ? hit[i] * Math.exp(-t / .004) : 0;
      ratios.forEach((k, m) => { s += Math.sin(TAU * f0 * k * t) * Math.exp(-t / taus[m]) / (1 + m); });
      x[i] = s;
    }
    return x;
  },
  thud(r, rate) {
    const n = Math.round(between(r, .25, .6) * rate), f = between(r, 55, 110);
    const x = lp1(lp1(white(r, n, rate), 340, rate), 340, rate);
    return map(x, (v, i) => { const t = i / rate; return 6 * v * Math.exp(-t / .07) + .8 * Math.sin(TAU * f * t) * Math.exp(-t / .09); });
  },
  // Stick-slip: a jittered impulse train through a structural resonance.
  creak(r, rate) {
    const dur = between(r, .7, 2.6), n = Math.round(dur * rate), x = new Float32Array(n);
    const rate0 = between(r, 18, 60), glide = between(r, -.35, .35), res = between(r, 110, 420);
    let next = 0;
    for (let i = 0; i < n; i++) {
      const u = i / n;
      if (i >= next) { x[i] = .6 + r(); next = i + Math.round(rate / (rate0 * (1 + glide * u)) * between(r, .8, 1.25)); }
    }
    const y = svf(svf(x, res, 5, 'bp', rate), res * 1.9, 3, 'bp', rate);
    // Impulse response height falls with the sample rate; keep the level fixed.
    return map(y, (v, i) => v * Math.sin(Math.PI * i / n) ** .7 * 2 * rate / 1000);
  },
  // Flying debris: band noise whose centre drops as it passes (Doppler),
  // tumbling amplitude, loudest at the closest point.
  whizz(r, rate, big) {
    const dur = big ? between(r, .5, 1.1) : between(r, .16, .5), n = Math.round(dur * rate);
    const f0 = big ? between(r, 160, 320) : between(r, 900, 2600), tumble = big ? between(r, 5, 11) : between(r, 14, 45);
    const x = svf(white(r, n, rate), t => f0 * (1.32 - .6 * t / dur), big ? 2 : 3.5, 'bp', rate);
    return map(x, (v, i) => {
      const u = i / n, t = i / rate;
      return v * Math.sin(Math.PI * u) ** 2 * (1 + .65 * Math.sin(TAU * tumble * t)) * (big ? 14 : 8);
    });
  },
  // One roll of thunder: low noise with an irregular crackle inside.
  roll(r, rate, dur) {
    const n = Math.round(dur * rate), cut = between(r, 70, 240), atk = between(r, .05, .3);
    const base = lp1(lp1(white(r, n, rate), cut, rate), cut, rate), wob = wander(r, n, between(r, 2, 6), rate);
    const pops = new Float32Array(n), density = between(r, 10, 40) / rate;
    for (let i = 0; i < n; i++) if (r() < density) pops[i] = r() * 2 - 1;
    const crackle = lp1(pops, between(r, 400, 1400), rate);
    return map(base, (v, i) => {
      const t = i / rate, env = Math.min(1, t / atk) * Math.exp(-t / (dur * .38));
      return env * (v * 9 * (1 + .5 * wob[i]) + crackle[i] * 1.8);
    });
  },
  // Turbulent wind band with gusts.
  wind(r, rate, n, lo, hi) {
    const fc = between(r, lo, hi), drift = wander(r, n, .25, rate);
    const x = svf(white(r, n, rate), t => fc * (1 + .3 * drift[Math.min(n - 1, Math.round(t * rate))]), between(r, .55, 1.1), 'bp', rate);
    const gust = wander(r, n, between(r, .3, 1.4), rate);
    return map(x, (v, i) => v * (.55 + .45 * gust[i]));
  },
  // Wind whistling through a gap or a cable: a resonance with a slow glide.
  howl(r, rate, n) {
    const f = between(r, 260, 1100), drift = wander(r, n, .3, rate), q = between(r, 18, 40);
    const x = svf(white(r, n, rate), t => f * (1 + .12 * drift[Math.min(n - 1, Math.round(t * rate))]), q, 'bp', rate);
    return map(x, v => v * 16);
  },
  rumble(r, rate, n, hz) { const x = lp1(lp1(lp1(white(r, n, rate), hz, rate), hz, rate), hz, rate); return map(x, v => v * 30); },
};

// Grains scattered over [t0, t1] by a density envelope.
// Layout (L: times, bearings, levels) and signal (r) draw from separate
// streams, so the spatial design does not move with the sample rate.
function scatter(F, r, L, rate, count, t0, t1, make, dirOf, ampOf) {
  for (let k = 0; k < count; k++) {
    const t = t0 + (t1 - t0) * L() ** 1.3, g = make(r, rate);
    emit(F, g, Math.round(t * rate), dirOf(t), ampOf(t));
  }
}

// Friedlander overpressure pulse, Tp positive phase, b decay.
function friedlander(t, Tp, b) { return t < 0 ? 0 : (1 - t / Tp) * Math.exp(-b * t / Tp); }

// ---- stems ------------------------------------------------------------------
// k: Class time scale (sim positive phase / Class I positive phase).
function stems(size, rate) {
  const spec = DISASTERS[size], E = impactEnergy({ ...spec, strength: 1 });
  const base = impactEnergy({ ...DISASTERS.localized, strength: 1 });
  const k = E.duration / base.duration, D = E.duration;
  const R = name => mulberry(hashStr(`${size}:${name}`));
  const N = s => Math.round(s * rate);
  const out = {};

  // Direct shock close in: Friedlander with turbulent shocklets on the front,
  // a broadband splash, the chest thump and the debris roar behind it. Soft
  // saturation: the pressure overloads the ear.
  {
    const r = R('crack_near'), n = N(3.4 * k), x = new Float32Array(n);
    const Tp = .2 * k, lets = Array.from({ length: 5 }, () => [between(r, .0015, .022), between(r, .2, .5), between(r, .003, .008)]);
    const splash = hp1(white(r, n, rate), 1800, rate), tail = G.rumble(r, rate, n, 110);
    let pops = 0;
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      let s = friedlander(t, Tp, 1.15) * Math.min(1, i / 2);
      for (const [at, a, tp] of lets) s += a * friedlander(t - at, tp, 1.3);
      if (t < .35 && r() < 600 / rate * Math.exp(-t / .08)) pops = (r() * 2 - 1) * .8;
      pops *= .9;
      const f = 24 + 13 * Math.exp(-t / .25);
      s += splash[i] * .55 * Math.exp(-t / .045) + pops;
      s += .42 * (1 - Math.exp(-t / .01)) * Math.exp(-t / (.7 * k)) * (Math.sin(TAU * f * t) + .35 * Math.sin(TAU * 2 * f * t) + .2 * Math.sin(TAU * 3 * f * t));
      s += tail[i] * Math.min(1, t / .06) * Math.exp(-t / (1.1 * k)) * .22;
      x[i] = s;
    }
    let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v));
    out.crack_near = { mono: map(x, v => Math.tanh(2.2 * v / peak)) };
  }
  // Far out: no sharp crack. Absorption has rounded the N-wave into a dull
  // report; the rolling thunder follows in the rumble stem.
  {
    const r = R('crack_far'), n = N(2.8 * k), Tn = .09 * k, x = new Float32Array(n);
    for (let i = 0; i < n; i++) x[i] = i / rate < Tn ? 1 - 2 * i / rate / Tn : 0;
    const nwave = lp1(lp1(x, 700, rate), 700, rate), tail = G.rumble(r, rate, n, 85);
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      x[i] = 1.6 * nwave[i] + .6 * Math.sin(TAU * (27 + 6 * Math.exp(-t / .3)) * t) * Math.exp(-t / (.55 * k)) * Math.min(1, t / .015)
        + tail[i] * Math.min(1, t / .1) * Math.exp(-t / (1.4 * k)) * .45;
    }
    out.crack_far = { mono: x };
  }
  // The rising fireball: a deep combustion roar that breathes with the
  // buoyant vortex; seamless loop.
  {
    const r = R('fireball'), n = N(10), brown = G.rumble(r, rate, n, 150), body = svf(white(r, n, rate), 230, .8, 'bp', rate);
    const turb = wander(r, n, 1.7, rate);
    let pop = 0;
    for (let i = 0; i < n; i++) {
      const t = i / rate, breath = .72 + .28 * Math.sin(TAU * .37 * t + .8 * Math.sin(TAU * .11 * t));
      if (r() < 7 / rate) pop = r() * 2 - 1;
      pop *= .995;
      brown[i] = breath * (brown[i] * .9 + body[i] * (.5 + .3 * turb[i])) + .3 * Math.sin(TAU * (28 + 3 * Math.sin(TAU * .23 * t)) * t) + pop * .25;
    }
    out.fireball = { mono: lp1(brown, 2400, rate), loop: true };
  }

  // Ground wave: P jolt then S roll from below and toward ground zero, every
  // window frame and loose sheet around the listener chattering with it.
  {
    const r = R('ground'), L = R('ground:layout'), len = 6.5 * k, F = field(N(len));
    const motion = t => Math.min(1, t / .03) * Math.exp(-t / (.9 * k)) * .6 + Math.exp(-(((t - .55 * k) / (.9 * k)) ** 2)) * 1;
    const p = G.rumble(r, rate, F.n, 45);
    map(p, (v, i) => { const t = i / rate; return v * motion(t) + .5 * motion(t) * Math.sin(TAU * (31 - 7 * Math.min(1, t / 3)) * t); });
    emit(F, p, 0, [0, -65], 1.2);
    for (let j = 0; j < 4; j++) emit(F, map(G.rumble(r, rate, F.n, 30), (v, i) => v * motion(i / rate)), 0, [between(L, -70, 70), -45], .45);
    scatter(F, r, L, rate, Math.round(380 * k), 0, len * .8, G.rattle, () => [between(L, -180, 180), between(L, -5, 40)], t => .35 * motion(t) * between(L, .3, 1));
    scatter(F, r, L, rate, 6, .3, len * .7, G.creak, () => [between(L, -180, 180), between(L, 0, 30)], t => .5 * motion(t));
    out.ground = { foa: F };
  }

  // Shock field close in: the front slapping back off the facades (sides
  // first, then behind as it passes), the glass of the district going in a
  // wave from the ground-zero side round to the back, shards raining down,
  // and the first structures giving way.
  {
    const r = R('shock_near'), L = R('shock_near:layout'), len = 5.5 * k, F = field(N(len));
    for (let j = 0, t = .012; j < 46 && t < 1.8 * k; j++, t += between(L, .006, .05) * (1 + 3 * t)) {
      const tp = between(L, .02, .06), m = N(tp * 6), g = new Float32Array(m);
      for (let i = 0; i < m; i++) g[i] = friedlander(i / rate, tp, 1.3);
      const slap = lp1(g, between(L, 1400, 5000) / (1 + t), rate);
      const side = L() < .5 ? 1 : -1, behind = Math.min(1, t / (.6 * k));
      emit(F, slap, N(t), [side * between(L, 50 + 90 * behind, 120 + 60 * behind), between(L, 0, 25)], .6 * Math.exp(-t / (.4 * k)) * between(L, .5, 1));
    }
    scatter(F, r, L, rate, Math.round(900 * k), 0, .7 * k, G.glass,
      t => { const sweep = 180 * Math.min(1, t / (.7 * k)); return [(L() < .5 ? 1 : -1) * between(L, 0, sweep + 20), between(L, 0, 45)]; },
      t => .32 * between(L, .2, 1) * Math.exp(-t / (.5 * k)));
    scatter(F, r, L, rate, Math.round(500 * k), .15, 3.2 * k, G.glass, () => [between(L, -180, 180), between(L, -50, -10)],
      t => .12 * between(L, .2, 1) * Math.exp(-t / (1.4 * k)));
    for (let j = 0; j < 4; j++) {
      const t = between(L, .3, 3 * k), crash = G.roll(r, rate, between(L, 1.2, 2.6));
      emit(F, crash, N(t), [between(L, -160, 160), between(L, 0, 20)], .5);
      scatter(F, r, L, rate, 18, t, t + 1.2, G.thud, () => [between(L, -160, 160), 0], () => .25 * L());
    }
    out.shock_near = { foa: F };
  }

  // Blast wind: hurricane flow pouring out of ground zero, howling through
  // every gap, debris tearing past the head front to back, things hitting.
  {
    const r = R('blast'), L = R('blast:layout'), len = 6 * D, F = field(N(len));
    const env = t => Math.min(1, t / .06) * Math.exp(-t / (1.6 * D));
    for (let j = 0; j < 14; j++) {
      const back = j >= 10, w = G.wind(r, rate, F.n, 70, 700);
      map(w, (v, i) => v * env(i / rate));
      emit(F, w, 0, back ? [between(L, 140, 220), between(L, 0, 30)] : [between(L, -70, 70), between(L, 0, 30)], back ? .3 : .85);
    }
    const low = map(G.rumble(r, rate, F.n, 80), (v, i) => v * env(i / rate));
    emit(F, low, 0, [0, 10], 1.1);
    for (let j = 0; j < 6; j++) {
      const h = map(G.howl(r, rate, F.n), (v, i) => v * env(i / rate) ** 1.5);
      emit(F, h, 0, [between(L, -180, 180), between(L, 0, 50)], .14);
    }
    for (let j = 0; j < Math.round(70 * k); j++) {
      const t = between(L, .02, 3 * D) * between(L, .3, 1), big = L() < .18, g = G.whizz(r, rate, big);
      const side = L() < .5 ? 1 : -1, a0 = between(L, 5, 45), el = between(L, 0, 30);
      emit(F, g, N(t), u => [side * (a0 + (180 - 2 * a0) * u), el * (1 - .5 * u)], (big ? .45 : .28) * env(t) ** .7);
    }
    scatter(F, r, L, rate, Math.round(40 * k), .05, 4 * D, (rr, rt) => L() < .5 ? G.clang(rr, rt) : G.thud(rr, rt),
      () => [between(L, -180, 180), between(L, -10, 15)], t => .25 * env(t) ** .5 * between(L, .3, 1));
    out.blast = { foa: F };
  }

  // Negative phase: the outflow dies into a lull, then the air is pulled
  // back toward ground zero, from behind the listener; the city groans.
  {
    const r = R('negative'), L = R('negative:layout'), len = 11 * k, F = field(N(len));
    const env = t => Math.min(1, Math.max(0, t - .7 * k) / (1.5 * k)) * Math.exp(-Math.max(0, t - 2.2 * k) / (5 * k));
    for (let j = 0; j < 10; j++) {
      const w = map(G.wind(r, rate, F.n, 55, 320), (v, i) => v * env(i / rate));
      emit(F, w, 0, j < 8 ? [between(L, 140, 220), between(L, 0, 25)] : [between(L, -90, 90), between(L, 0, 20)], j < 8 ? .85 : .2);
    }
    for (let j = 0; j < Math.round(16 * k); j++) {
      const t = between(L, 1.2 * k, 7 * k), g = G.whizz(r, rate, L() < .4), side = L() < .5 ? 1 : -1, a0 = between(L, 10, 50);
      emit(F, g, N(t), u => [side * (180 - a0 - (180 - 2 * a0) * u), 10], .3 * env(t));
    }
    scatter(F, r, L, rate, Math.round(160 * k), 0, 2.5 * k, G.glass, () => [between(L, -180, 180), between(L, -60, -15)], t => .08 * Math.exp(-t / k) * L());
    scatter(F, r, L, rate, Math.round(9 * k), .4, len * .8, G.creak, () => [between(L, -180, 180), between(L, 0, 35)], () => between(L, .4, .8));
    for (let j = 0; j < 5; j++) emit(F, G.roll(r, rate, between(L, 1.5, 3.5)), N(between(L, 1.5, len - 3)), [between(L, -180, 180), between(L, 0, 15)], .35);
    out.negative = { foa: F };
  }

  // Rolling thunder: the report returning from the fireball, the cloud base
  // and the city at many bearings, long after the front has passed.
  {
    const r = R('rumble'), L = R('rumble:layout'), len = 20 * k, F = field(N(len));
    const sub = G.rumble(r, rate, F.n, 40);
    map(sub, (v, i) => { const t = i / rate; return (v + .4 * Math.sin(TAU * 31 * t) * (.6 + .4 * Math.sin(TAU * .13 * t))) * Math.min(1, t / .4) * Math.exp(-t / (7 * k)); });
    emit(F, sub, 0, [0, 25], .9);
    for (let j = 0; j < Math.round(20 * k); j++) {
      const t = len * .75 * L() ** 1.8, early = t < 3 * k;
      const dir = early ? [between(L, -40, 40), between(L, 5, 40)] : L() < .3 ? [between(L, -180, 180), between(L, 50, 75)] : [between(L, -160, 160), between(L, 0, 20)];
      emit(F, G.roll(r, rate, between(L, 1.6, 5) * k), N(t), dir, between(L, .4, 1) * Math.exp(-t / (9 * k)));
    }
    out.rumble = { foa: F };
  }

  // Afterwind: steady inflow drawn past the listener toward the stem, with
  // the column roaring low ahead. Seamless loop.
  {
    const r = R('afterwind'), L = R('afterwind:layout'), len = 12, F = field(N(len));
    for (let j = 0; j < 10; j++) emit(F, G.wind(r, rate, F.n, 90, 900), 0, j < 7 ? [between(L, 130, 230), between(L, 0, 25)] : [between(L, -100, 100), between(L, 5, 25)], j < 7 ? .7 : .3);
    for (let j = 0; j < 2; j++) emit(F, G.howl(r, rate, F.n), 0, [between(L, -180, 180), between(L, 10, 40)], .08);
    emit(F, G.rumble(r, rate, F.n, 70), 0, [0, 25], .22);
    out.afterwind = { foa: F, loop: true };
  }
  return { out, k, D, travel: E.travel };
}

// Threshold-shift ringing: a tone near the 4 kHz noise notch, a little
// different in each ear, over a faint hiss. Head-locked.
function ears(rate) {
  const r = mulberry(hashStr('ears')), n = Math.round(16 * rate);
  const L = svf(white(r, n, rate), 4000, 9, 'bp', rate), Rr = svf(white(r, n, rate), 4180, 9, 'bp', rate);
  for (let i = 0; i < n; i++) {
    const t = i / rate, env = Math.min(1, t / .08) * Math.exp(-t / 5.5);
    L[i] = env * (Math.sin(TAU * 3990 * t + .4 * Math.sin(TAU * .7 * t)) + .5 * L[i]);
    Rr[i] = env * (.85 * Math.sin(TAU * 4170 * t + .4 * Math.sin(TAU * .5 * t)) + .5 * Rr[i]);
  }
  return [L, Rr];
}

// Equal-power fold of the tail onto the head, applied to every channel alike.
function fold(chans, rate, seconds = .8) {
  const m = Math.round(seconds * rate), n = chans[0].length;
  const out = chans.map(c => c.slice(0, n - m));
  for (const [ci, c] of chans.entries()) {
    for (let i = 0; i < m; i++) {
      const u = i / m;
      out[ci][i] = c[i] * Math.sin(u * Math.PI / 2) + c[n - m + i] * Math.cos(u * Math.PI / 2);
    }
  }
  return out;
}
function normalise(chans, target = .89) {
  let peak = 0;
  for (const c of chans) for (const v of c) peak = Math.max(peak, Math.abs(v));
  for (const c of chans) for (let i = 0; i < c.length; i++) c[i] *= target / (peak || 1);
  return chans;
}

// Every stem of one class as channel arrays, edges faded, loops folded.
export function render(size, rate = 32000) {
  const { out, k, D, travel } = stems(size, rate);
  const res = {};
  for (const [name, s] of Object.entries(out)) {
    let chans = s.foa ? [s.foa.W, s.foa.Y, s.foa.Z, s.foa.X] : [s.mono];
    if (s.loop) chans = fold(chans, rate);
    else for (const c of chans) for (let i = 0; i < 256; i++) c[c.length - 1 - i] *= i / 256;
    res[name] = { chans: normalise(chans), loop: !!s.loop, foa: !!s.foa };
  }
  return { stems: res, k, D, travel };
}
export { ears };

// ---- sprites + encoding -----------------------------------------------------
const PAD = .4;
function sprite(list, rate, channels) {
  const total = list.reduce((a, s) => a + Math.round(PAD * rate) + s.chans[0].length, Math.round(PAD * rate));
  const data = Array.from({ length: channels }, () => new Float32Array(total)), table = {};
  let at = Math.round(PAD * rate);
  for (const s of list) {
    s.chans.forEach((c, ci) => data[ci].set(c, at));
    table[s.name] = { at: +(at / rate).toFixed(5), dur: +(s.chans[0].length / rate).toFixed(5), loop: s.loop };
    at += s.chans[0].length + Math.round(PAD * rate);
  }
  return { data, table };
}
function encode(path, chans, rate, kbps) {
  const n = chans[0].length, c = chans.length, pcm = new Float32Array(n * c);
  for (let i = 0; i < n; i++) for (let j = 0; j < c; j++) pcm[i * c + j] = chans[j][i];
  const res = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', String(rate), '-ac', String(c), '-i', 'pipe:0',
    '-c:a', 'libmp3lame', '-b:a', `${kbps}k`, ...(c === 2 ? ['-joint_stereo', '0'] : []), path], { input: Buffer.from(pcm.buffer), maxBuffer: 1 << 30 });
  if (res.status !== 0) throw new Error(`ffmpeg failed for ${path}: ${res.stderr}`);
}

function main() {
  const RATE = 32000, root = join(dirname(fileURLToPath(import.meta.url)), '../..'), dir = join(root, 'public/audio/nuclear');
  mkdirSync(dir, { recursive: true });
  const manifest = { version: 1, rate: RATE, generator: 'scripts/audio/synth-nuclear.mjs', order: 'ACN/SN3D W Y Z X; a = W X, b = Y Z', classes: {} };
  for (const size of ['localized', 'regional']) {
    const { stems: S, k, D, travel } = render(size, RATE);
    const foa = Object.entries(S).filter(([, s]) => s.foa).map(([name, s]) => ({ name, ...s }));
    const mono = Object.entries(S).filter(([, s]) => !s.foa).map(([name, s]) => ({ name, ...s }));
    const f = sprite(foa, RATE, 4), m = sprite(mono, RATE, 1);
    // Pair channels so no file holds a sum/difference the encoder could
    // mid/side; both files share settings, so they decode aligned.
    encode(join(dir, `${size}_a.mp3`), [f.data[0], f.data[3]], RATE, 112);
    encode(join(dir, `${size}_b.mp3`), [f.data[1], f.data[2]], RATE, 112);
    encode(join(dir, `${size}_mono.mp3`), m.data, RATE, 96);
    manifest.classes[size] = { k: +k.toFixed(4), positivePhase: +D.toFixed(4), travel: +travel.toFixed(4),
      foa: { a: `${size}_a.mp3`, b: `${size}_b.mp3`, stems: f.table }, mono: { file: `${size}_mono.mp3`, stems: m.table } };
  }
  const e = ears(RATE);
  encode(join(dir, 'ears.mp3'), normalise(e), RATE, 96);
  manifest.ears = { file: 'ears.mp3', dur: +(e[0].length / RATE).toFixed(5) };
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(JSON.stringify(manifest.classes, null, 1));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
