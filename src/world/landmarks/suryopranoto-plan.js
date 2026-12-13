/**
 * Jl. Suryopranoto + Jl. Balikpapan Raya (Petojo, Harmoni to Cideng) busway corridor.
 *
 * Verified (Google satellite 20z, Dec 2026 capture): Koridor 3/8 runs in a fenced central busway the whole way from
 * Simpang Harmoni to Jl. Balikpapan Raya; both busway edges carry a continuous fence line with posts, broken only at
 * zebra crossings, the Petojo halte and cross-street openings. OSM carries no barrier way here, so the fence comes
 * from this planner. Fence look (grey steel panel, 1.25 m) is inferred: Street View could not be fetched.
 */

export const SURYO_SPINE = [[-1815, -1397], [-1408, -1468], [-1185, -1510], [-919, -1558], [-871, -1609], [-760, -1759], [-728, -1802]];
export const SURYO_HARMONI_BOX = [-795, -690, -1835, -1720];
export const FENCE = { h: 1.25, post: 2.4, picket: 0.6, edgeOff: 0.14, gapXw: 4.5, gapSig: 9, gapStop: 3.5, gapCross: 7, minRun: 6, carClear: 0.35 };

const segDist = (x, z, a, b) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
};
export const spineDist = (x, z) => {
  let d = Infinity;
  for (let i = 1; i < SURYO_SPINE.length; i++) d = Math.min(d, segDist(x, z, SURYO_SPINE[i - 1], SURYO_SPINE[i]));
  return d;
};
const inHarmoni = (x, z) => x > SURYO_HARMONI_BOX[0] && x < SURYO_HARMONI_BOX[1] && z > SURYO_HARMONI_BOX[2] && z < SURYO_HARMONI_BOX[3];

const segX = (p, q, r, s) => {
  const d = (q[0] - p[0]) * (s[1] - r[1]) - (q[1] - p[1]) * (s[0] - r[0]);
  if (Math.abs(d) < 1e-9) return null;
  const t = ((r[0] - p[0]) * (s[1] - r[1]) - (r[1] - p[1]) * (s[0] - r[0])) / d;
  const u = ((r[0] - p[0]) * (q[1] - p[1]) - (r[1] - p[1]) * (q[0] - p[0])) / d;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t] : null;
};

/**
 * roads: [{ id, c, w, l: [[x,z],...] }]; xw: [[[x,z],...]]; sig: [[x,z]]; stops: [[x,z]]; haltes: [ring]
 * Returns fence runs: [{ pts: [[x,z],...], side, road }] each a straight-ish polyline sampled every FENCE.post metres.
 */
const CAR_CLASS = /^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|service|living_street)(_link)?$/;
export function planBuswayFences({ roads, xw = [], sig = [], stops = [], haltes = [] }) {
  const busways = roads.filter(r => r.c === 'busway' && r.l.length > 1 && r.l.every(([x, z]) => spineDist(x, z) < 14));
  const crossers = roads.filter(r => r.c !== 'busway' && r.c !== 'footway' && r.l.length > 1 && !(r.l.every(([x, z]) => spineDist(x, z) < 14)));
  const inHalte = (x, z) => haltes.some(ring => {
    let xs = Infinity, xe = -Infinity, zs = Infinity, ze = -Infinity;
    for (const [px, pz] of ring) { xs = Math.min(xs, px); xe = Math.max(xe, px); zs = Math.min(zs, pz); ze = Math.max(ze, pz); }
    return x > xs - FENCE.gapStop && x < xe + FENCE.gapStop && z > zs - FENCE.gapStop && z < ze + FENCE.gapStop;
  });
  /* Koridor 3/8 is two one-way busway ways side by side: the fence rides the outer edge only, never the gap between them. */
  const inOtherLane = (self, x, z) => busways.some(o => o !== self && o.l.some((p, j) => j > 0 && segDist(x, z, o.l[j - 1], p) < o.w / 2 + 1.0));
  /* Where the mapped carriageway runs right up to the busway, the separator is a kerb, not a fence: a post there would stand in traffic. */
  const carriage = roads.filter(r => CAR_CLASS.test(r.c || '') && r.l.length > 1);
  const inCarriage = (x, z) => carriage.some(o => o.l.some((p, j) => j > 0 && segDist(x, z, o.l[j - 1], p) < (o.w || 3) / 2 + FENCE.carClear));
  const runs = [];
  for (const r of busways) {
    for (const side of [-1, 1]) {
      const off = r.w / 2 + FENCE.edgeOff;
      const line = [];
      for (let i = 1; i < r.l.length; i++) {
        const a = r.l[i - 1], b = r.l[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L < 1e-3) continue;
        const tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L, nx = tz * side, nz = -tx * side;
        const pa = [a[0] + nx * off, a[1] + nz * off], pb = [b[0] + nx * off, b[1] + nz * off];
        const cuts = [];
        for (const c of crossers) for (let j = 1; j < c.l.length; j++) {
          const hit = segX(pa, pb, c.l[j - 1], c.l[j]);
          if (hit) cuts.push([hit, FENCE.gapCross + (c.w || 3) / 2]);
        }
        for (const z of xw) for (let j = 1; j < z.length; j++) {
          const hit = segX(pa, pb, z[j - 1], z[j]);
          if (hit) cuts.push([hit, FENCE.gapXw]);
        }
        for (let s = 0; s <= L; s += FENCE.post) {
          const x = pa[0] + tx * s, zz = pa[1] + tz * s;
          let open = inHarmoni(x, zz) || inHalte(x, zz) || inOtherLane(r, x, zz) || inCarriage(x, zz);
          if (!open) for (const [p, g] of cuts) if (Math.hypot(x - p[0], zz - p[1]) < g) { open = true; break; }
          if (!open) for (const p of sig) if (Math.hypot(x - p[0], zz - p[1]) < FENCE.gapSig) { open = true; break; }
          if (!open) for (const p of stops) if (Math.hypot(x - p[0], zz - p[1]) < FENCE.gapStop + 6) { open = true; break; }
          line.push(open ? null : [+x.toFixed(2), +zz.toFixed(2)]);
        }
      }
      let cur = [];
      const flush = () => {
        if (cur.length > 1 && Math.hypot(cur[cur.length - 1][0] - cur[0][0], cur[cur.length - 1][1] - cur[0][1]) >= FENCE.minRun) runs.push({ pts: cur, side, road: r.id });
        cur = [];
      };
      for (const p of line) {
        if (!p) { flush(); continue; }
        if (cur.length && Math.hypot(p[0] - cur[cur.length - 1][0], p[1] - cur[cur.length - 1][1]) > FENCE.post * 1.6) flush();
        cur.push(p);
      }
      flush();
    }
  }
  return runs;
}

/*
 * Jl. Kesehatan florist row (verified: six florists pinned on Google Maps between the Suryopranoto light and Jl. Kesehatan I,
 * Glory, Errata, Paduka, Osan, Yetty, Toko Bunga Jakarta Pusat). Buckets on stepped racks spill onto the walk; layout inferred.
 */
export const KESEHATAN = { road: 'w31295290', from: 10, to: 96, step: 3.4, off: 1.7 };
/* Dealer showrooms matched by parcel placeName (Google pins sit in the setback, so the footprint match is inferred). */
export const DEALERS = [
  { id: 'w494064082', brand: 'TOYOTA', sub: 'Astrido Harmoni', bg: 0xffffff, fg: 0xd71920 },
  { id: 'w494063907', brand: 'WULING', sub: 'Prima Harmoni', bg: 0xffffff, fg: 0xc8102e },
];

const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const inRing = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };

export function planFloristRow(line, w, rings) {
  const out = [];
  let acc = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L;
    for (let s = (KESEHATAN.step - (acc % KESEHATAN.step)) % KESEHATAN.step; s < L; s += KESEHATAN.step) {
      const S = acc + s;
      if (S < KESEHATAN.from || S > KESEHATAN.to) continue;
      for (const sd of [-1, 1]) {
        if (hash(S, sd) < 0.18) continue;
        const o = w / 2 + KESEHATAN.off, x = a[0] + tx * s + tz * sd * o, z = a[1] + tz * s - tx * sd * o;
        if (rings.some(r => inRing(x, z, r))) continue;
        /* rack faces the carriageway: its front normal points back toward the road centreline */
        out.push({ x: +x.toFixed(2), z: +z.toFixed(2), ang: Math.atan2(tz, tx), face: [-tz * sd, tx * sd], seed: hash(S * 3.1, sd * 7.7) });
      }
    }
    acc += L;
  }
  return out;
}

/* Longest edge whose outward normal looks at the corridor spine: the street frontage of a dealer footprint. */
export function frontEdge(ring) {
  let A = 0;
  for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; A += p[0] * q[1] - q[0] * p[1]; }
  const s = A > 0 ? 1 : -1;
  let best = null, bs = -Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 3) continue;
    const t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [s * t[1], -s * t[0]], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const ahead = spineDist(m[0] + n[0] * 4, m[1] + n[1] * 4) < spineDist(m[0], m[1]) - 1;
    const score = (ahead ? 1000 : 0) + L - spineDist(m[0], m[1]);
    if (score > bs) { bs = score; best = { a, b, L, t, n, m }; }
  }
  return best;
}

/*
 * Footprints south of Suryopranoto between the two Jl. Tanah Abang branches. Inferred heights (hs 2) made them 5-storey
 * hip-roofed blocks; the Google satellite tile at -6.17007,106.81890 (Dec 2026) shows flat concrete decks on 2-3 storey
 * shops and offices, no pitched roof anywhere. Storey counts are read from roof shadows: inferred, not surveyed.
 */
export const SURYOPRANOTO_CURATION = Object.freeze({
  w493644186: { n: 'Ruko Sudut Tanah Abang I', h: 10.5, st: 0, t: 'commercial', own: true, note: 'Blok ruko 3 lantai utara Jl. Tanah Abang I (Street View Apr 2025). Titik Nawilis berada pada dua jejak di selatan, bukan di sini.' },
  w493644145: { n: 'Nyata Factory Outlet', h: 10.5, st: 0, t: 'commercial', own: true, note: 'Deret toko Turun Harga / Things Untouched / Nyata FO menghadap Jl. Suryopranoto: 3 lantai dak beton datar (satelit Google Des 2026, inferred).' },
  w493644141: { n: 'STIE Jayakusuma', h: 14, st: 0, t: 'office', own: true, note: 'Kampus STIE Jayakusuma 4 lantai (OSM building:levels=4), atap dak datar seperti seluruh blok Jl. Tanah Abang (satelit Google Des 2026).' },
});
