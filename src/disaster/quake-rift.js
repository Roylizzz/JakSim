import * as THREE from 'three';
import { installCraterShader, RIFT_MAX, RIFT_OPEN } from './crater-shader.js';
import { slipAt } from './quake-source.js';
import { rng } from './random.js';

// Geological ground rupture & fracture excavations, shared bit-identically by
// three consumers: ground discard (crater-shader.js qkRiftGap), the 10-column
// stepped asphalt/strata/rubble trench mesh here, and CPU queries (riftAt).
//
//   crustal (surface rupture)  fractal midpoint-displaced jagged fault chain
//                              with en-echelon jogs + kinked conjugate Riedel splays
//   megathrust                 narrow meandering canal/alluvium lateral-spreading
//                              fissures (no straight Hollywood canyons)
//   intraslab / buried         compact localized pavement-buckling stress cracks

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const fract = x => x - Math.floor(x);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// Multi-octave angular ridged brittle fracture edge profile.
// Exact mirror of qkRiftJit / qkRiftJitF in crater-shader.js.
export const riftJit = (s, side, k) => {
  const a = Math.abs(fract(s * 0.0135 + k * 0.37 + side * 0.19) - 0.5) * 4 - 1;
  const b = Math.abs(fract(s * 0.0410 - k * 0.61 + side * 0.43) - 0.5) * 4 - 1;
  const c = Math.abs(fract(s * 0.1180 + k * 1.13 - side * 0.31) - 0.5) * 4 - 1;
  const d = Math.sin(s * 0.290 + k * 2.1 + side * 1.7);
  return clamp(0.96 + 0.34 * a + 0.21 * b + 0.12 * c + 0.06 * d, 0.36, 1.68);
};

// Shared jagged centerline zig-zag pinned to 0 at segment ends (uc=0, 1) so
// chained polyline segments join with zero gap while fracturing sharply inside.
// Exact mirror of qkRiftSway / qkRiftSwayF in crater-shader.js.
export const riftSway = (s, uc, k, hw) => {
  const z1 = Math.abs(fract(s * 0.0085 + k * 0.29) - 0.5) * 4 - 1;
  const z2 = Math.abs(fract(s * 0.0290 - k * 0.73 + 0.31) - 0.5) * 4 - 1;
  const z3 = Math.abs(fract(s * 0.0830 + k * 1.41 + 0.17) - 0.5) * 4 - 1;
  const pin = Math.sin(Math.PI * clamp(uc));
  return (0.58 * z1 + 0.28 * z2 + 0.14 * z3) * Math.min(hw * 2.4, 14) * pin;
};

const FISSURES = {
  // Megathrust: major alluvial liquefaction & lateral-spreading ground chasms
  // ripping across soft Jakarta basin corridors & canal banks.
  megathrust: { sets: 5, thr: 6.2, len: [170, 410], hw: [2.4, 5.4], depthK: 1.9, minSep: 460 },
  // Intraslab: sharp localized high-PGA structural heave & pavement-buckling splits.
  intraslab:  { sets: 4, thr: 6.4, len: [95, 225], hw: [1.5, 3.4], depthK: 1.7, minSep: 440 },
  // Fallback buried crustal fissures (unused when crustal breaks surface, kept for blind-fault tests).
  crustal:    { sets: 4, thr: 6.6, len: [140, 310], hw: [2.2, 4.8], depthK: 2.0, minSep: 520 },
};

// Parameter range [t0, t1] of a->b inside the rectangle, or null.
export function clipLine(ax, az, bx, bz, b) {
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dz = bz - az;
  for (const [p, q] of [[-dx, ax - b.x0], [dx, b.x1 - ax], [-dz, az - b.z0], [dz, b.z1 - az]]) {
    if (p === 0) { if (q < 0) return null; continue; }
    const r = q / p;
    if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r);
    if (t0 > t1) return null;
  }
  return [t0, t1];
}

function push(segs, ax, az, bx, bz, hw, depth, tA, tB, taper, bounds) {
  if (segs.length >= RIFT_MAX) return null;
  const c = clipLine(ax, az, bx, bz, bounds);
  if (!c) return null;
  const dx = bx - ax, dz = bz - az;
  const s = {
    ax: ax + dx * c[0], az: az + dz * c[0], bx: ax + dx * c[1], bz: az + dz * c[1],
    hw, depth, tA: tA + (tB - tA) * c[0], tB: tA + (tB - tA) * c[1], taper,
  };
  if (Math.hypot(s.bx - s.ax, s.bz - s.az) > 26) { segs.push(s); return s; }
  return null;
}

// Recursive midpoint-displaced fractal polyline along [s0..s1] of a crustal fault.
function fractalFaultPoints(f, s0, s1, nSegs, maxJog, random) {
  const nx = -f.sz, nz = f.sx;
  const pts = [
    { s: s0, x: f.ax + f.sx * f.L * s0, z: f.az + f.sz * f.L * s0, jog: 0 },
    { s: s1, x: f.ax + f.sx * f.L * s1, z: f.az + f.sz * f.L * s1, jog: 0 },
  ];
  let amp = maxJog;
  while (pts.length - 1 < nSegs) {
    const next = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      if (next.length - 1 + (pts.length - 1 - i) < nSegs) {
        const sM = (a.s + b.s) * 0.5;
        // Asymmetric jagged lateral step-over (Riedel shear jog).
        const sgn = random() < 0.5 ? -1 : 1;
        const j = sgn * amp * (0.35 + 0.65 * random());
        next.push({
          s: sM,
          x: (a.x + b.x) * 0.5 + nx * j,
          z: (a.z + b.z) * 0.5 + nz * j,
          jog: Math.abs(j),
        });
      }
      next.push(b);
    }
    pts.length = 0;
    for (const p of next) pts.push(p);
    amp *= 0.62;
  }
  return pts;
}

export function buildRifts(q, { bounds, cells, field }) {
  const segs = [];
  const random = rng((q.seed ^ 0x51f7a) >>> 0);
  const t0 = q.time;
  if (q.surface && q.kind === 'crustal') {
    const f = q.fault, peak = Math.max(...q.slip);
    const visSlip = s => Math.max(slipAt(q, s), .45 * peak * smooth(0, .06, s) * (1 - smooth(.94, 1, s)));
    // Massive tectonic crustal fault scarp (9..22m fractured chasm, varied strongly by asperity).
    const hwAt = s => clamp(4.6 + 5.8 * visSlip(s), 4.4, 11.2);
    const tAt = s => Math.abs(s - q.along) * f.L / q.vr + .25;
    const c = clipLine(f.ax, f.az, f.bx, f.bz, bounds);
    if (c && (c[1] - c[0]) * f.L > 60) {
      const len = (c[1] - c[0]) * f.L;
      const nSegs = Math.max(8, Math.min(16, Math.ceil(len / 155)));
      const maxJog = Math.min(84, Math.max(34, len * 0.055));
      const pts = fractalFaultPoints(f, c[0], c[1], nSegs, maxJog, random);
      const chain = [];
      for (let k = 0; k < pts.length - 1; k++) {
        const a = pts[k], b = pts[k + 1];
        const hw = clamp((hwAt(a.s) + hwAt(b.s)) * 0.5 * (0.84 + 0.34 * random()), 4.2, 12.0);
        const depth = 2.05 * hw + 5.0;
        const added = push(segs, a.x, a.z, b.x, b.z, hw, depth, tAt(a.s), tAt(b.s), false, bounds);
        if (added) chain.push({ seg: added, a, b });
      }
      // Conjugate Riedel shear splays erupt from fault-bend vertices as bold kinked 2-link fractures!
      const bends = pts.slice(1, -1).sort((u, v) => v.jog - u.jog);
      const splayCap = Math.min(5, Math.floor((RIFT_MAX - segs.length) / 2));
      for (let i = 0; i < splayCap && i < bends.length; i++) {
        const bp = bends[i];
        const side = random() < .68 ? 1 : -1, fwd = random() < .5 ? 1 : -1;
        const ang1 = side * (22 + 24 * random()) * Math.PI / 180;
        const dx0 = f.sx * fwd, dz0 = f.sz * fwd;
        const d1x = dx0 * Math.cos(ang1) - dz0 * Math.sin(ang1), d1z = dx0 * Math.sin(ang1) + dz0 * Math.cos(ang1);
        const L1 = (95 + 190 * random()) * (.72 + .35 * Math.max(0, q.Mw - 6));
        const hw1 = clamp(hwAt(bp.s) * (.38 + .24 * random()), 1.8, 4.8);
        const tStart = tAt(bp.s) + .22;
        const mx = bp.x + d1x * L1, mz = bp.z + d1z * L1;
        const tMid = tStart + .55 + L1 / 380;
        push(segs, bp.x, bp.z, mx, mz, hw1, 2.0 * hw1 + 2.8, tStart, tMid, true, bounds);
        // Kinked secondary tip branching sharply to tapered end.
        const ang2 = ang1 + side * (16 + 24 * random()) * Math.PI / 180;
        const d2x = dx0 * Math.cos(ang2) - dz0 * Math.sin(ang2), d2z = dx0 * Math.sin(ang2) + dz0 * Math.cos(ang2);
        const L2 = L1 * (.55 + .45 * random());
        const hw2 = hw1 * .62;
        push(segs, mx, mz, mx + d2x * L2, mz + d2z * L2, hw2, 1.8 * hw2 + 1.8, tMid, tMid + .5 + L2 / 340, true, bounds);
      }
    }
  }
  // Secondary / non-surface ground failure:
  // - Megathrust: bold alluvial lateral-spreading & liquefaction slumps near target + canal banks.
  // - Intraslab: localized high-PGA pavement-buckle / differential settlement fractures near target + peaks.
  // - Crustal (surface): up to 1 nearby liquefied slump pocket if slots remain.
  const spec = FISSURES[q.kind] ?? FISSURES.crustal;
  const sets = q.surface && q.kind === 'crustal' ? Math.min(1, Math.floor((RIFT_MAX - segs.length) / 2)) : spec.sets;
  let peak = 0;
  for (const m of field) peak = Math.max(peak, m.mmi);
  const thr = Math.min(spec.thr, peak - .95);
  const tx = q.target?.x ?? q.hypo.x, tz = q.target?.z ?? q.hypo.z;
  const ranked = [];
  for (let k = 0; k < cells.length; k++) {
    const m = field[k], c = cells[k];
    if (m.mmi < thr) continue;
    const dTgt = Math.hypot(c.x - tx, c.z - tz);
    // Focus proximity boost guarantees visible major ground failure right inside the player's viewport
    // while remaining sets still hit Jakarta's softest canal/basin hotspots.
    const tgtBoost = 1.0 + 3.2 * Math.exp(-dTgt / 520);
    const canalBias = q.kind === 'megathrust' && (c.waterKm ?? 5) < 0.45 ? 2.2 : 1.0;
    const liqWeight = q.kind === 'megathrust' ? (.35 + 3.2 * (m.liq || 0)) : (.55 + 1.6 * (m.liq || 0));
    ranked.push([(m.mmi - thr + .25) * liqWeight * canalBias * tgtBoost, k]);
  }
  ranked.sort((a, b) => b[0] - a[0]);
  const centres = [];
  for (const [, k] of ranked) {
    if (centres.length >= sets) break;
    const c = cells[k];
    if (centres.some(o => Math.hypot(o.x - c.x, o.z - c.z) < spec.minSep)) continue;
    centres.push({ x: c.x, z: c.z, m: field[k] });
  }
  for (const c of centres) {
    if (segs.length >= RIFT_MAX) break;
    const away = Math.atan2(c.z - q.hypo.z, c.x - q.hypo.x);
    const th1 = away + Math.PI / 2 + (random() - .5) * 1.15;
    const L = spec.len[0] + (spec.len[1] - spec.len[0]) * random();
    const tA = Math.max(0.4, c.m.tS - t0 + 1.2 + .18 * Math.min(18, c.m.td || 6) * random());
    const hw = spec.hw[0] + (spec.hw[1] - spec.hw[0]) * random();
    const depth = spec.depthK * hw + 2.2;
    // Build a 2-link jagged kinked fracture chasm (NEVER straight parallel lines!).
    const d1x = Math.cos(th1), d1z = Math.sin(th1);
    const l1 = L * (.48 + .16 * random());
    const ax = c.x - d1x * l1 * .62, az = c.z - d1z * l1 * .62;
    const mx = ax + d1x * l1, mz = az + d1z * l1;
    const tMid = tA + l1 / 240;
    push(segs, ax, az, mx, mz, hw, depth, tA, tMid, true, bounds);
    if (segs.length < RIFT_MAX) {
      const kink = (random() < .5 ? -1 : 1) * (20 + 28 * random()) * Math.PI / 180;
      const th2 = th1 + kink;
      const d2x = Math.cos(th2), d2z = Math.sin(th2);
      const l2 = L * (.46 + .22 * random());
      push(segs, mx, mz, mx + d2x * l2, mz + d2z * l2, hw * (.74 + .24 * random()), depth * .88, tMid, tMid + l2 / 220, true, bounds);
    }
    // For Megathrust soft zones, add a bold stepped en-echelon companion slump crack at an oblique angle.
    if (q.kind === 'megathrust' && segs.length < RIFT_MAX && random() < .85) {
      const n1x = -d1z, n1z = d1x;
      const offS = (random() < .5 ? -1 : 1) * (28 + 42 * random());
      const th3 = th1 + (random() - .5) * .68;
      const l3 = L * (.55 + .35 * random());
      const sx = c.x + n1x * offS - Math.cos(th3) * l3 * .4;
      const sz = c.z + n1z * offS - Math.sin(th3) * l3 * .4;
      const hw3 = hw * (.68 + .26 * random());
      push(segs, sx, sz, sx + Math.cos(th3) * l3, sz + Math.sin(th3) * l3, hw3, spec.depthK * hw3 + 1.8, tA + .55, tA + .55 + l3 / 220, true, bounds);
    }
  }
  return segs;
}

export function packRifts(segs, out, boxOut = null) {
  out.fill(0);
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    out.set([s.ax, s.az, s.bx, s.bz, s.taper ? -s.hw : s.hw, s.depth, s.tA, s.tB], i * 8);
    if (boxOut) {
      const pad = Math.min(Math.abs(s.hw) * 2.4, 14) + Math.abs(s.hw) * 1.7 + 38;
      x0 = Math.min(x0, s.ax - pad, s.bx - pad);
      z0 = Math.min(z0, s.az - pad, s.bz - pad);
      x1 = Math.max(x1, s.ax + pad, s.bx + pad);
      z1 = Math.max(z1, s.az + pad, s.bz + pad);
    }
  }
  if (boxOut) { boxOut[0] = x0; boxOut[1] = z0; boxOut[2] = x1; boxOut[3] = z1; }
}

// Mirrors qkRiftGap in crater-shader.js. t: seconds since the main shock
// (Infinity: the final shape). gap < 0 inside; (dx, dz) points at the rift.
export function riftAt(segs, x, z, t = Infinity, openOnly = false) {
  let best = null;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i], ex = s.bx - s.ax, ez = s.bz - s.az, L = Math.max(1, Math.hypot(ex, ez));
    const ux = ex / L, uz = ez / L, nx = -uz, nz = ux;
    const along = (x - s.ax) * ux + (z - s.az) * uz, u = along / L, e = s.hw / L;
    if (u < -e || u > 1 + e) continue;
    const uc = clamp(u);
    const kSeg = i * 1.7;
    const sway = riftSway(along, uc, kSeg, s.hw);
    const lat = (x - s.ax) * nx + (z - s.az) * nz - sway;
    const side = lat >= 0 ? 1 : -1;
    const tOpen = s.tA + (s.tB - s.tA) * uc;
    const open = t === Infinity ? 1 : smooth(tOpen, tOpen + RIFT_OPEN, t);
    const taper = s.taper ? Math.sqrt(Math.max(0, Math.sin(Math.PI * uc))) : 1;
    const hw = s.hw * open * taper * riftJit(along, side, kSeg);
    if (openOnly && !(hw > 0)) continue;
    const gap = Math.abs(lat) - hw;
    if (!best || gap < best.gap) best = { gap, hw, tOpen, dx: -nx * side, dz: -nz * side, seg: i };
  }
  return best;
}

// 10-column stepped geological fracture trench:
//   0: outer skirt tucked cleanly below plaza/terrain (-0.28m) -> ZERO coplanar z-fighting!
//   1: heaved & unevenly tilted broken pavement lip emerging cleanly above ground
//   2: sheared asphalt/concrete slab thickness overhang (-0.44m)
//   3: jagged stepped sub-base / rocky shear shelf
//   4: uneven rubble-choked crevice floor (wet silt sheen in megathrust liquefaction)
const LATS = [-1.28, -1.04, -0.96, -0.74, -0.24, 0.24, 0.74, 0.96, 1.04, 1.28];
const LEVELS = [0, 1, 2, 3, 4, 4, 3, 2, 1, 0];
const COLS = LATS.length;

export function createRiftMesh(ctx, scope, segs) {
  if (!segs.length) return null;
  const rift = [], elevs = [], idx = [];
  const baseYAt = ctx.terrain?.getBaseY ? (x, z) => ctx.terrain.getBaseY(x, z) : () => 0;
  let base = 0;
  segs.forEach((s, i) => {
    const dx = s.bx - s.ax, dz = s.bz - s.az;
    const L = Math.max(1, Math.hypot(dx, dz));
    const ux = dx / L, uz = dz / L;
    // Minimal end cap miter (<= 1.5m) instead of full hw overlap prevents coplanar self-z-fighting at chained bends!
    const e = s.taper ? Math.min(0.06, s.hw / L) : Math.min(0.018, 1.6 / Math.max(1, L));
    const rows = Math.max(4, Math.ceil(L * (1 + 2 * e) / 2.2));
    for (let r = 0; r <= rows; r++) {
      const u = -e + (1 + 2 * e) * r / rows;
      const along = u * L;
      const rowElev = baseYAt(s.ax + ux * along, s.az + uz * along);
      for (let c = 0; c < COLS; c++) {
        rift.push(i, u, LATS[c], LEVELS[c]);
        elevs.push(rowElev);
      }
      if (r) for (let c = 0; c < COLS - 1; c++) {
        const a = base + (r - 1) * COLS + c, b = base + r * COLS + c;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    base += (rows + 1) * COLS;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(rift.length / 4 * 3), 3));
  g.setAttribute('aRift', new THREE.Float32BufferAttribute(rift, 4));
  g.setAttribute('aRiftElev', new THREE.Float32BufferAttribute(elevs, 1));
  g.setIndex(idx);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .94, metalness: 0, side: THREE.DoubleSide, flatShading: true });
  mat.onBeforeCompile = sh => {
    installCraterShader(ctx, sh);
    sh.vertexShader = '#define QUAKE_RIFT_WALL\nattribute vec4 aRift;\nattribute float aRiftElev;\nvarying vec3 vRift;\nvarying vec3 vWPos2;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      {
        int ri = int(aRift.x + .5);
        vec4 A = uQkRift[2 * ri], B = uQkRift[2 * ri + 1];
        vec2 ab = A.zw - A.xy;
        float L = max(1.0, length(ab));
        vec2 dir = ab / L, nrm = vec2(-dir.y, dir.x);
        float uc = clamp(aRift.y, 0.0, 1.0);
        float tOpen = mix(B.z, B.w, uc);
        float open = smoothstep(tOpen, tOpen + ${RIFT_OPEN.toFixed(1)}, uQkRiftM.y);
        float taper = B.x < 0.0 ? sqrt(max(0.0, sin(3.14159265 * uc))) : 1.0;
        float hw0 = abs(B.x);
        float along = aRift.y * L;
        float kSeg = float(ri) * 1.7;
        float side = sign(aRift.z), lat = abs(aRift.z);
        float sway = qkRiftSway(along, uc, kSeg, hw0);
        float jit = qkRiftJit(along, side, kSeg);
        float hw = hw0 * open * taper * jit;
        // Uneven jagged shelf inset on inner walls so the trench looks fractured, not extruded.
        float rockN = abs(fract(along * 0.087 + kSeg * 1.9 + side * 0.41) - 0.5) * 2.0;
        float slabN = abs(fract(along * 0.165 - kSeg * 0.8 + side * 0.27) - 0.5) * 2.0;
        float latEff = aRift.w > 2.5 && aRift.w < 3.5 ? mix(lat, lat * (0.76 + 0.34 * rockN), 0.75) : lat;
        vec2 xz = A.xy + dir * along + nrm * (sway + side * hw * latEff);
        float elev = uQk.w > 0.5 ? texture2D(uQkTex, clamp((xz - uQkBox.xy) * uQkBox.zw, 0.0, 1.0)).a : aRiftElev;
        // Deterministic per-segment micro-offset (4mm) prevents coplanar z-fighting at segment joints.
        float segBias = float(ri) * 0.004;
        float lipH = (0.34 + 0.22 * slabN) * min(hw0 * 0.55, 3.6) * open * taper;
        float depth = B.y * open * taper;
        float y = elev - 0.28 + segBias;
        if (aRift.w > 0.5 && aRift.w < 1.5) y = elev + max(0.24 * open * taper, lipH) + segBias;
        else if (aRift.w >= 1.5 && aRift.w < 2.5) y = elev - min(depth * 0.25, 0.44 + 0.18 * slabN) * open * taper + segBias;
        else if (aRift.w >= 2.5 && aRift.w < 3.5) y = elev - depth * (0.38 + 0.24 * rockN) + segBias;
        else if (aRift.w >= 3.5) y = elev - depth * (0.90 + 0.14 * slabN) + segBias;
        transformed = vec3(xz.x, y, xz.y);
        vWPos2 = transformed;
        vRift = vec3(aRift.w, clamp((elev - y) / max(0.5, B.y), 0.0, 1.0), open * taper);
      }`);
    sh.fragmentShader = '#define QUAKE_RIFT_WALL\nvarying vec3 vRift;\nvarying vec3 vWPos2;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      {
        float d = clamp(vRift.y, 0.0, 1.0);
        float nFine = scarNoise(vWPos2.xz * 1.35 + vWPos2.y * 0.8);
        float nMed = scarNoise(vWPos2.xz * 0.42 + 4.3);
        float nRock = scarNoise(vec2(vWPos2.x * 0.25 + vWPos2.z * 0.25, vWPos2.y * 1.4));
        // 4 geological layers: torn charcoal asphalt lip -> grey crushed concrete aggregate ->
        // stratified Jakarta ochre/silt alluvial clay -> shadowed rubble chunks & damp seepage floor.
        vec3 asphaltLip = mix(vec3(.21, .20, .19), vec3(.34, .32, .29), nFine);
        vec3 concreteEdge = mix(vec3(.44, .41, .37), vec3(.58, .54, .48), nFine);
        vec3 basecourse = mix(vec3(.38, .34, .28), vec3(.48, .42, .34), nRock);
        float band = fract(d * 6.5 + 0.18 * nMed);
        vec3 clay = mix(vec3(.26, .20, .14), vec3(.41, .33, .23), smoothstep(.38, .62, band));
        vec3 soil = mix(concreteEdge, basecourse, smoothstep(.02, .11, d));
        soil = mix(soil, clay, smoothstep(.10, .26, d));
        // Broken concrete chunks & angular stones on shelves and crevice floor.
        float boulder = smoothstep(.56, .82, nFine * 0.65 + nMed * 0.35);
        vec3 floorC = mix(vec3(.11, .095, .082), vec3(.30, .27, .24), boulder);
        vec3 c = asphaltLip;
        if (vRift.x < 1.5) {
          c = mix(asphaltLip, concreteEdge, smoothstep(0.45, 0.92, vRift.x) * (0.45 + 0.4 * nFine));
        } else if (vRift.x < 2.5) {
          c = mix(asphaltLip, concreteEdge, 0.62 + 0.25 * nFine);
        } else {
          c = soil * mix(.92, .10, smoothstep(.05, .78, d));
        }
        if (vRift.x > 3.5 || d > 0.86) {
          c = mix(c, floorC * (0.48 + 0.32 * boulder), smoothstep(0.72, 0.94, d));
          // Megathrust liquefaction damp mud/seepage at fissure bottom.
          float wetMud = uQkRiftM.w * smoothstep(0.55, 0.95, d);
          c = mix(c, vec3(0.09, 0.085, 0.072), wetMud * 0.65);
        }
        diffuseColor.rgb = c;
      }`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      {
        float wetFloor = uQkRiftM.w * smoothstep(0.52, 0.92, clamp(vRift.y, 0.0, 1.0));
        roughnessFactor = mix(roughnessFactor, 0.28, wetFloor);
      }`).replace('#include <opaque_fragment>', `
      outgoingLight *= mix(1.0, .08, smoothstep(.04, .65, clamp(vRift.y, 0.0, 1.0)));
      #include <opaque_fragment>`);
  };
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'disaster:rift';
  mesh.userData.dyn = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  scope.trackGeometry?.(g);
  scope.trackMaterial?.(mat);
  ctx.scene.add(mesh);
  return mesh;
}
