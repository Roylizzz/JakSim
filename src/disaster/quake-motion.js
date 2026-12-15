import { QUAKE_KINDS, ruptureDistance, slipAt } from './quake-source.js';

// Ground motion from the source spectrum, not from a shake preset.
// Stochastic point-source model (Boore 2003, SMSIM): Brune omega-squared
// source, finite-fault effective distance (Yenier & Atkinson 2015),
// geometric spreading, anelastic Q(f), quarter-wavelength site
// amplification (Boore & Joyner 1997) with a basin resonance, kappa, and
// random-vibration theory for PGA, PGV, PGD and 5%-damped Sa(T)
// (Boore & Joyner 1984 rms duration, Cartwright & Longuet-Higgins peak).
// MMI from PGV/PGA after Worden et al. (2012).
//
// Site inputs for Jakarta (sediment depth, Vs30, water table) are proxies
// derived from the DEM and latitude, flagged 'estimated'. They follow the
// published shape of the Jakarta basin (deepening north to ~1.2 km), not a
// measured geotechnical survey.

export const PERIODS = Object.freeze([.1, .2, .3, .5, .75, 1, 1.5, 2, 3, 4, 6]);
const NF = 60, FREQ = new Float64Array(NF), DF = new Float64Array(NF);
for (let i = 0; i < NF; i++) FREQ[i] = .015 * (30 / .015) ** (i / (NF - 1));
for (let i = 0; i < NF; i++) DF[i] = ((FREQ[Math.min(NF - 1, i + 1)] - FREQ[Math.max(0, i - 1)]) / 2);
export { FREQ };

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const G = 981; // cm/s²

// Shear-wave profile: Vs(z) = a (z + 5)^0.3 in sediment, matched to Vs30,
// over Tertiary basement (3.2 km/s) at the basin depth H.
export function siteModel(vs30, H) {
  const n = .3, k = (35 ** (1 - n) - 5 ** (1 - n)) / (1 - n);
  const a = k * vs30 / 30;
  const vsAt = z => Math.min(2200, a * (z + 5) ** n);
  const ttTo = z => ((z + 5) ** (1 - n) - 5 ** (1 - n)) / (a * (1 - n)); // travel time to depth z, sediment
  const ttH = ttTo(H), vrock = 3200;
  const amp = new Float64Array(NF);
  const f0 = 1 / (4 * ttH), vH = H / ttH;
  const impedance = Math.min(4, (2.6 * vrock) / (2.0 * vH));
  for (let i = 0; i < NF; i++) {
    const f = FREQ[i], tq = 1 / (4 * f);
    let z;
    if (tq <= ttH) z = ((tq * a * (1 - n) + 5 ** (1 - n)) ** (1 / (1 - n))) - 5;
    else z = H + (tq - ttH) * vrock;
    const vbar = z / tq, rho = z < H ? 1.85 + .25 * clamp(z / H) : 2.5;
    let A = Math.sqrt((2.8 * 3500) / (rho * vbar));
    const x = (f / f0 - f0 / f) / .22;
    A *= 1 + (impedance - 1) * .55 / (1 + x * x);
    amp[i] = Math.max(1, A);
  }
  const kappa = .035 + .025 * clamp((400 - vs30) / 250);
  return { vs30, H, f0, T0: 1 / f0, amp, kappa, vsAt };
}

// Jakarta basin proxies. lat in degrees (negative south), elevation in m.
export function jakartaSite(lat, elev, waterKm) {
  const north = clamp((lat + 6.30) / .20);
  const H = 380 + 820 * north;
  const vs30 = clamp(172 + 5.2 * Math.max(0, elev) - 25 * north, 155, 390);
  const wtd = clamp(.8 + .09 * Math.max(0, elev), .8, 6);
  // Share of loose saturated sand in the upper ~10 m. The Jakarta alluvium
  // is mostly clay and silt (which do not liquefy); clean sand sits in
  // river-channel deposits along the rivers and canals.
  const sand = .1 + .55 * Math.exp(-waterKm / .25);
  return { H, vs30, wtd, waterKm, sand, provenance: 'estimated' };
}

// Zhu et al. (2017) global geospatial liquefaction model (non-coastal form)
// and its areal-extent transform, times the sand share of the deposit:
// the share of a site's ground that liquefies.
export function liquefaction(pgv, vs30, waterKm, wtd, sand = 1, precip = 1800) {
  if (!(pgv > 3)) return 0;
  const X = 8.801 + .334 * Math.log(pgv) - 1.918 * Math.log(vs30) + .0005408 * precip - .2054 * waterKm - .0333 * wtd;
  const P = 1 / (1 + Math.exp(-X));
  const extent = 49.15 / (1 + 42.4 * Math.exp(-9.165 * P)) ** 2 / 100;
  return clamp(extent * sand);
}

export function mmi(pgaG, pgv) {
  const la = Math.log10(Math.max(1e-4, pgaG * G)), lv = Math.log10(Math.max(1e-4, pgv));
  const a = la <= 1.57 ? 1.78 + 1.55 * la : -1.6 + 3.7 * la;
  const v = lv <= .53 ? 3.78 + 1.47 * lv : 2.89 + 3.16 * lv;
  return clamp(Math.max(a, v), 1, 10);
}

// Source and path constants of one event, shared by every site.
export function eventSpectrum(q) {
  const spec = QUAKE_KINDS[q.kind];
  const beta = spec.vs, rho = q.kind === 'crustal' ? 2.7 : 2.9;
  const M0 = q.M0 * 1e7; // dyne-cm
  const fc = 4.906e6 * beta * (q.stress / M0) ** (1 / 3);
  const C = .55 * Math.SQRT1_2 * 2 / (4 * Math.PI * rho * beta ** 3) * 1e-20;
  const hff = 10 ** (-.405 + .235 * q.Mw);
  const R1 = q.kind === 'crustal' ? 40 : q.kind === 'megathrust' ? 100 : 140;
  const src = new Float64Array(NF);
  for (let i = 0; i < NF; i++) {
    const f = FREQ[i], w = 2 * Math.PI * f;
    src[i] = C * M0 * w * w / (1 + (f / fc) ** 2);
  }
  // Deep sources barely excite surface waves.
  const surface = Math.exp(-(q.hypo.depth / 1000) / 30);
  return { fc, hff, R1, beta, src, Ts: 1 / fc, surface, q0: q.q0, eta: q.eta };
}

const SA = new Float64Array(NF);
function rvt(Y, Tgm, oscT) {
  let m0 = 0, m2 = 0, m4 = 0;
  for (let i = 0; i < NF; i++) {
    const w = 2 * Math.PI * FREQ[i], y = Y[i] * Y[i] * DF[i];
    m0 += y; m2 += y * w * w; m4 += y * w ** 4;
  }
  m0 *= 2; m2 *= 2; m4 *= 2;
  let Trms = Tgm;
  if (oscT) {
    const To = oscT / (2 * Math.PI * .05), g = Tgm / To;
    Trms = Tgm + To * (g ** 3 / (g ** 3 + 1 / 3));
  }
  const rms = Math.sqrt(m0 / Trms);
  const Nz = Math.max(1.33, Math.sqrt(m2 / m0) / Math.PI * Tgm);
  const l = Math.sqrt(2 * Math.log(Nz));
  return rms * (l + .5772 / l);
}

// Intensity measures at one site. rrup in metres. dir: directivity cosθ·X.
export function siteMotion(ev, site, rrup, directivity = 0) {
  const R = Math.hypot(rrup / 1000, ev.hff);
  const G1 = R <= ev.R1 ? 1 / R : (1 / ev.R1) * (ev.R1 / R) ** .5;
  const Tgm = ev.Ts + .05 * R;
  const A = new Float64Array(NF);
  let rockA = new Float64Array(NF);
  for (let i = 0; i < NF; i++) {
    const f = FREQ[i];
    const Q = ev.q0 * f ** ev.eta;
    rockA[i] = ev.src[i] * G1 * Math.exp(-Math.PI * f * R / (Q * ev.beta)) * Math.exp(-Math.PI * .035 * f);
  }
  const pgaRock = rvt(rockA, Tgm) / G;
  // Soft soil softens under strong shaking: less high-frequency gain.
  const soft = clamp((360 - site.vs30) / 200);
  for (let i = 0; i < NF; i++) {
    const f = FREQ[i], nl = 1 / (1 + soft * (pgaRock / .25) * clamp((f - .8) / 3.2));
    A[i] = rockA[i] / Math.exp(-Math.PI * .035 * f) * site.amp[i] * nl * Math.exp(-Math.PI * site.kappa * f);
  }
  const pga = rvt(A, Tgm) / G;
  for (let i = 0; i < NF; i++) SA[i] = A[i] / (2 * Math.PI * FREQ[i]);
  const pgv = rvt(SA, Tgm);
  for (let i = 0; i < NF; i++) SA[i] /= 2 * Math.PI * FREQ[i];
  const pgd = rvt(SA, Tgm);
  const sa = new Float32Array(PERIODS.length);
  for (let k = 0; k < PERIODS.length; k++) {
    const T = PERIODS[k], fn = 1 / T;
    for (let i = 0; i < NF; i++) {
      const f = FREQ[i];
      SA[i] = A[i] * fn * fn / Math.sqrt((fn * fn - f * f) ** 2 + (2 * .05 * f * fn) ** 2);
    }
    // Rupture toward the site lengthens and strengthens long periods.
    const c = T <= .6 ? 0 : Math.min(.9, .55 * Math.log(T / .6));
    sa[k] = rvt(SA, Tgm, T) / G * clamp(Math.exp(c * (directivity - .35)), .6, 2.2);
  }
  return { pga, pgv, pgd, sa, td: Tgm, rrup, pgaRock, fS: clamp(pga * G / (2 * Math.PI * Math.max(.01, pgv)), .3, 12) };
}

// Linear interpolation of Sa in log period.
export function saAt(sa, T) {
  if (T <= PERIODS[0]) return sa[0];
  for (let k = 1; k < PERIODS.length; k++) {
    if (T <= PERIODS[k]) {
      const t = Math.log(T / PERIODS[k - 1]) / Math.log(PERIODS[k] / PERIODS[k - 1]);
      return sa[k - 1] * (1 - t) + sa[k] * t;
    }
  }
  return sa[PERIODS.length - 1] * (PERIODS.at(-1) / T) ** 1.5;
}

// Along-strike directivity measure X·cosθ at a site (Somerville 1997 form).
export function directivity(q, x, z) {
  const f = q.fault, hs = q.along * f.L;
  const s = (x - f.ax) * f.sx + (z - f.az) * f.sz;
  const toward = s - hs, len = Math.hypot(x - q.hypo.x, z - q.hypo.z, q.hypo.depth) || 1;
  const X = Math.min(1, Math.abs(Math.min(f.L, Math.max(0, s)) - hs) / f.L);
  return X * Math.abs(toward) / len;
}

// Saragoni-Hart envelope, peak 1 at 0.2·Td.
export function envelope(tau, td) {
  if (!(tau > 0)) return 0;
  const eps = .2, eta = .05, b = -eps * Math.log(eta) / (1 + eps * (Math.log(eps) - 1));
  const u = tau / (eps * td);
  return u ** b * Math.exp(b * (1 - u));
}

// Permanent co-seismic surface displacement of a surface rupture (elastic
// rebound of a dislocation from the surface to depth W·sinδ). Returns
// metres east, up, south into out.
export function permanentOffset(q, x, z, age, out) {
  out.x = out.y = out.z = 0;
  if (!q.surface) return out;
  const f = q.fault, s = ((x - f.ax) * f.sx + (z - f.az) * f.sz) / f.L;
  const n = (x - f.ax) * f.dipX + (z - f.az) * f.dipZ;
  const tipped = s < 0 || s > 1 ? Math.exp(-((((s < 0 ? -s : s - 1) * f.L) / 600) ** 2)) : 1;
  const sc = Math.min(1, Math.max(0, s));
  const t = (age - Math.abs(sc - q.along) * f.L / q.vr) / 1.6;
  const ramp = t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
  const D = slipAt(q, sc) * tipped * ramp;
  if (!D) return out;
  const r = q.rake * Math.PI / 180, d = q.dip * Math.PI / 180;
  const Wd = f.W * Math.sin(d), g = Math.atan(Wd / Math.max(.5, Math.abs(n))) / Math.PI, side = n >= 0 ? 1 : -1;
  const ss = D * Math.cos(r) * g * side;
  const up = D * Math.sin(r) * Math.sin(d) * g * (n >= 0 ? 1.2 : -.8);
  const perp = -D * Math.sin(r) * Math.cos(d) * g * side;
  out.x = f.sx * ss + f.dipX * perp; out.z = f.sz * ss + f.dipZ * perp; out.y = up;
  return out;
}

export { ruptureDistance };
