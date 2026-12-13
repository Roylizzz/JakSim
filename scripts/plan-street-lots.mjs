/* Candidates only. The atlas compiler checks host identity and footprint fit. */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const load = f => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'public/data', f))));
const REC = load('jakpus.json.gz'), OV = load('overture-gapfill.json.gz').buildings;
const { PLACE_PINS } = await import('../src/data/place-pins.js');
const ENR = load('overture-enrichment.json.gz').byId || {};
/* A footprint that Google or Overture already names (Yoshinoya, Elba Electronics...) is a real business, never a lot for an invented brand. */
const placeName = id => (PLACE_PINS[id] && PLACE_PINS[id][0]) || (ENR[id] && (ENR[id].n || ENR[id].br)) || '';
const pts = a => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i] / 2, a[i + 1] / 2]); return o; };
const inPoly = (W, x, z) => { let c = false; for (let i = 0, j = W.length - 1; i < W.length; j = i++) { const [xi, zi] = W[i], [xj, zj] = W[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
const area = W => Math.abs(W.reduce((s, p, i) => { const q = W[(i + 1) % W.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;

/* Ids already built by hand anywhere in the source */
const curated = new Set();
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (p.endsWith('.js') && e.name !== 'street-lots.js') for (const m of fs.readFileSync(p, 'utf8').matchAll(/['"]((?:w|r|ov_)[0-9a-f]{5,})['"]/g)) curated.add(m[1]); } })(path.join(ROOT, 'src'));

const CELL = 40, blds = REC.filter(r => r.k === 'b').map(r => ({ id: r.id, n: r.n, pn: placeName(r.id), t: r.t, h: r.h, W: pts(r.r[0]) }));
const all = blds.concat(OV.map(o => ({ id: o.id, W: pts(o.r[0]) })));
const put = (g, x0, x1, z0, z1, v) => { for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) { const k = i + ',' + j; (g.get(k) || g.set(k, []).get(k)).push(v); } };
const at = (g, x, z) => g.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL)) || [];
const BG = new Map(), RG = new Map();
for (const b of all) { const X = b.W.map(p => p[0]), Z = b.W.map(p => p[1]); put(BG, Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z), b); }
for (const r of REC.filter(r => r.k === 'r' && !r.y && !/footway|steps|path|pedestrian|cycleway|busway|motorway|construction/.test(r.c || ''))) {
  const P = pts(Array.isArray(r.p[0]) ? r.p[0] : r.p);
  for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]]; put(RG, Math.min(a[0], b[0]) - 34, Math.max(a[0], b[0]) + 34, Math.min(a[1], b[1]) - 34, Math.max(a[1], b[1]) + 34, { a, b, w: (r.w || 4) / 2, c: r.c }); }
}
const road = (x, z) => { let d = 99, c = ''; for (const s of at(RG, x, z)) { const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], t = Math.max(0, Math.min(1, ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / (dx * dx + dz * dz || 1))), q = Math.hypot(x - s.a[0] - t * dx, z - s.a[1] - t * dz) - s.w; if (q < d) { d = q; c = s.c; } } return { d, c }; };
const hit = (x, z, self) => at(BG, x, z).some(b => b.id !== self && inPoly(b.W, x, z));

function obb(W) {
  let best = null;
  for (let i = 0; i < W.length; i++) {
    const p = W[i], q = W[(i + 1) % W.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 2) continue;
    const u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], v = [-u[1], u[0]], A = W.map(r => r[0] * u[0] + r[1] * u[1]), B = W.map(r => r[0] * v[0] + r[1] * v[1]);
    const a0 = Math.min(...A), a1 = Math.max(...A), b0 = Math.min(...B), b1 = Math.max(...B), s = (a1 - a0) * (b1 - b0);
    if (!best || s < best.s) best = { s, u, v, L: a1 - a0, D: b1 - b0, c: [u[0] * (a0 + a1) / 2 + v[0] * (b0 + b1) / 2, u[1] * (a0 + a1) / 2 + v[1] * (b0 + b1) / 2] };
  }
  return best;
}

/* Street side of a building: nearest road, nothing standing between */
function front(b, minW) {
  const o = obb(b.W); if (!o) return null;
  let best = null;
  for (const [n, w, d] of [[o.u, o.D, o.L], [[-o.u[0], -o.u[1]], o.D, o.L], [o.v, o.L, o.D], [[-o.v[0], -o.v[1]], o.L, o.D]]) {
    if (w < minW) continue;
    const t = [-n[1], n[0]], mx = o.c[0] + n[0] * d / 2, mz = o.c[1] + n[1] * d / 2, r = road(mx, mz), r2 = road(mx + n[0] * 1.5, mz + n[1] * 1.5);
    if (r.d < 1 || r.d > 11 || r2.d > r.d - 1) continue;
    let clear = true;
    for (let e = 0.6; e < r.d && clear; e += 1.2) for (const k of [-0.5, -0.25, 0, 0.25, 0.5]) if (hit(mx + n[0] * e + t[0] * w * k, mz + n[1] * e + t[1] * w * k, b.id)) clear = false;
    if (clear && (!best || r.d < best.gap)) best = { n, w, d, gap: r.d, c: r.c, x: o.c[0], z: o.c[1], fill: area(b.W) / o.s };
  }
  return best;
}

const NAMED = [[/alfamart/i, 'mini', 'alfamart'], [/alfamidi/i, 'mini', 'alfamidi'], [/indomaret/i, 'mini', 'indomaret'], [/kopi kenangan/i, 'cafe', 'kopi-kenangan'], [/^(?!.*\b(sate|soto|rujak|ketupat|katupek)\b).*padang/i, 'padang', ''], [/warteg/i, 'warteg', '']];
const lots = [], R = v => +v.toFixed(2);
const add = (b, f, kind, brand, real) => lots.push({ id: b.id, kind, brand, n: real ? (b.n || b.pn) : '', x: R(f.x), z: R(f.z), nx: +f.n[0].toFixed(4), nz: +f.n[1].toFixed(4), w: R(f.w), d: R(f.d), gap: R(f.gap), c: f.c, real });
for (const b of blds) {
  const m = NAMED.find(([re]) => re.test(b.n || b.pn || '')); if (!m || curated.has(b.id) || b.h > 9) continue;
  const f = front(b, 4); if (f && f.w < 40 && f.d < 40) add(b, f, m[1], m[2], true);
}
lots.sort((a, b) => a.id < b.id ? -1 : 1);
fs.writeFileSync(path.join(ROOT, 'src/data/street-lots.js'), `/* Generated by scripts/plan-street-lots.mjs. Named candidates, not verified layouts. */\nexport const STREET_LOTS = [\n${lots.map(l => '  ' + JSON.stringify(l)).join(',\n')},\n];\n`);
const count = {}; for (const l of lots) count[l.kind + ' ' + l.brand + (l.real ? ' real' : '')] = (count[l.kind + ' ' + l.brand + (l.real ? ' real' : '')] || 0) + 1;
console.log(lots.length, count);
