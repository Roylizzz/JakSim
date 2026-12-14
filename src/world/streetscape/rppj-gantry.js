import { buildJunctionRppjLines } from './osm-signage-atlas.js';

/* Places an overhead direction sign across a real carriageway: posts on both shoulders, boards over the lanes of the traffic that reads them,
   destinations taken from the streets that meet at the next junction. roads: {id, w, c, n, o, ly, l} with l as [x, z] points. */
const DRIVE = /^(trunk|primary|secondary|tertiary|residential|unclassified)(_link)?$/, STEP = 5;
const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], q = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / q)); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const lineD = (x, z, l) => { let d = 1e9; for (let i = 1; i < l.length; i++) d = Math.min(d, segD(x, z, l[i - 1], l[i])); return d; };
const key = p => `${Math.round(p[0] * 2)},${Math.round(p[1] * 2)}`;
const at = (l, s) => { for (let i = 1; i < l.length; i++) { const dx = l[i][0] - l[i - 1][0], dz = l[i][1] - l[i - 1][1], L = Math.hypot(dx, dz); if (L && (s <= L || i === l.length - 1)) { const k = Math.min(1, s / L); return { x: l[i - 1][0] + dx * k, z: l[i - 1][1] + dz * k, t: [dx / L, dz / L] }; } s -= L; } return null; };
const len = l => l.reduce((s, p, i) => i ? s + Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0, 0);
const along = (x, z, l) => { let best = [1e9, 0], s = 0; for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (!L) continue; const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L / L)), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (d < best[0]) best = [d, s + t * L]; s += L; } return best; };

/* Point key -> [road, first index of that key] for drivable, non-layered roads, in road order: same legs, same order as scanning every road. */
const NONE = [], _junctionIdx = new WeakMap();
export function junctionIndex(roads) {
  let idx = _junctionIdx.get(roads);
  if (idx) return idx;
  idx = new Map();
  for (const o of roads) {
    if (o.ly || !DRIVE.test(o.c)) continue;
    const seen = new Set();
    for (let j = 0; j < o.l.length; j++) {
      const k = key(o.l[j]); if (seen.has(k)) continue; seen.add(k);
      let list = idx.get(k); if (!list) idx.set(k, list = []); list.push([o, j]);
    }
  }
  _junctionIdx.set(roads, idx);
  return idx;
}

/* Street names at the next junctions ahead, as a driver heading along dir sees them */
export function destinations(roads, way, s, sign) {
  let rd = way, pos = s, dir = sign;
  for (let hop = 0; hop < 6; hop++) {
    const pts = dir > 0 ? rd.l : [...rd.l].reverse(), L = len(rd.l), from = dir > 0 ? pos : L - pos; let run = 0;
    for (let i = 1; i < pts.length; i++) {
      const dx = pts[i][0] - pts[i - 1][0], dz = pts[i][1] - pts[i - 1][1], q = Math.hypot(dx, dz); run += q; if (!q || run < from + 8) continue;
      const k = key(pts[i]), legs = [], tx = dx / q, tz = dz / q;
      for (const [o, j] of junctionIndex(roads).get(k) || NONE) {
        if (o === rd) continue;
        for (const [m, ok] of [[j + 1, true], [j - 1, !o.o]]) { const p = o.l[m]; if (!p || !ok) continue; const d = Math.hypot(p[0] - o.l[j][0], p[1] - o.l[j][1]) || 1; legs.push({ rd: { r: { n: o.n } }, o, fwd: m > j, tx: (p[0] - o.l[j][0]) / d, tz: (p[1] - o.l[j][1]) / d }); }
      }
      const named = legs.filter(g => g.o.n && g.o.n !== way.n);
      if (named.length) { const lines = buildJunctionRppjLines(legs.filter(g => g.o.n), { r: { n: way.n } }, tx, tz); if (lines.length) return lines; }
      if (i === pts.length - 1) {
        const next = legs.filter(g => g.tx * tx + g.tz * tz > 0.3).sort((a, b) => (b.tx * tx + b.tz * tz) - (a.tx * tx + a.tz * tz))[0]; if (!next) return buildJunctionRppjLines([], { r: { n: way.n } }, tx, tz);
        rd = next.o; dir = next.fwd ? 1 : -1; pos = along(pts[i][0], pts[i][1], rd.l)[1]; break;
      }
    }
  }
  return buildJunctionRppjLines([], { r: { n: way.n } }, 1, 0);
}

/* Well known destinations, used when the streets ahead have no useful name. Points sit on the mapped building or street they name. */
export const PLACES = [['PACIFIC PLACE', -1965, 4595], ['BURSA EFEK INDONESIA', -2105, 4580], ['JL. SUDIRMAN', -2470, 4590], ['JL. SENOPATI', -2230, 5180], ['ASHTA DISTRICT 8', -2270, 5080], ['JL. WIDYA CHANDRA', -1640, 4800], ['JL. GATOT SUBROTO', -1560, 4420], ['SCBD PARK', -1960, 4930]];
export function placeLines(x, z, dx, dz, skip = []) {
  const out = {};
  for (const [text, px, pz] of [...PLACES].sort((a, b) => Math.hypot(a[1] - x, a[2] - z) - Math.hypot(b[1] - x, b[2] - z))) {
    const ax = px - x, az = pz - z, d = Math.hypot(ax, az); if (d < 60 || d > 950 || skip.includes(text)) continue;
    const dot = (ax * dx + az * dz) / d, cross = (dx * az - dz * ax) / d, arrow = dot > 0.72 ? '↑' : dot < -0.45 ? null : cross > 0 ? '→' : '←'; if (arrow && !out[arrow]) out[arrow] = { arrow, text };
  }
  return out;
}
const boardLines = (roads, way, s, sg, x, z, dx, dz) => {
  const real = destinations(roads, way, s, sg).filter(l => !/CENTRAL BUSINESS/.test(l.text)), near = placeLines(x, z, dx, dz, real.map(l => l.text)), got = {};
  for (const l of real) if (!/^(GG|JL)\. *$/.test(l.text) && l.text !== '') got[l.arrow] ||= l;
  for (const a of ['↑', '←', '→']) got[a] ||= near[a];
  return ['↑', '←', '→'].map(a => got[a]).filter(Boolean);
};

export function planGantry(roads, x, z, wallD = () => 99) {
  const near = roads.filter(r => !r.ly && r.l.length > 1 && lineD(x, z, r.l) < 160), ways = near.filter(r => DRIVE.test(r.c)).map(r => [along(x, z, r.l), r]).filter(q => q[0][0] < 45).sort((a, b) => a[0][0] - b[0][0]);
  for (const [[, s0], way] of ways) {
    const L = len(way.l);
    for (let k = 0; k < 41; k++) {
      const s = s0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * STEP; if (s < 3 || s > L - 3) continue;
      const p = at(way.l, s), [tx, tz] = p.t;
      for (const extra of [1.1, 2]) {
        const h = way.w / 2 + extra, posts = [[p.x - tz * h, p.z + tx * h], [p.x + tz * h, p.z - tx * h]];
        if (!posts.every(([a, b]) => wallD(a, b) > 1 && near.every(r => lineD(a, b, r.l) > (r === way ? 1 : r.w / 2 + 0.4)))) continue;
        const dirs = way.o ? [1] : [1, -1], boards = [];
        for (const sg of dirs) {
          const dx = tx * sg, dz = tz * sg, lines = boardLines(roads, way, s, sg, p.x, p.z, dx, dz), q = way.o ? 0 : way.w / 4;
          boards.push({ x: p.x + dz * q, z: p.z - dx * q, nx: -dx, nz: -dz, lines, w: way.o ? Math.min(5.4, way.w * 0.8) : Math.min(4.6, Math.max(2.6, way.w * 0.5 + 0.4)) });
        }
        if (!boards.some(b => b.lines.length)) return null;
        return { x: p.x, z: p.z, yaw: Math.atan2(tx, -tz), span: h * 2, posts, boards, way: way.id, roadW: way.w };
      }
    }
  }
  return null;
}
