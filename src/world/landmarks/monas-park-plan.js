/**
 * Taman Monas site plan: one source of truth for the paved Pelataran Merdeka ring, the Silang Merdeka
 * carriageways, the park fence and its gates. Ground, roads, fences and vegetation all read from here.
 *
 * Evidence (docs/research/monas-medan-merdeka-gate1.md):
 * - Ring and west plaza traced from Esri World Imagery z18 reprojected to JakSim metres; 90.7% of the
 *   OSM-unmapped ground inside the ring octagon classifies as pavement on that imagery (VERIFIED).
 * - Carriageway width from perpendicular imagery profiles across all four diagonals: 15-20 m of asphalt
 *   per OSM centreline including the kerbside coach/car parking lane, ~14 m planted median (VERIFIED).
 * - Fence grammar from Street View Apr 2025 (Jl. Medan Merdeka Barat, Selatan) and Mar 2020 (Utara):
 *   dark-green bar panels on a concrete kerb, slim white round posts, white square gate piers (VERIFIED).
 *   Height 2.4 m and post rhythm are read from photo proportion (INFERRED).
 * - Gate openings are the breaks between OSM fence ways; their five public names follow detik.com,
 *   Sep 2025 (VERIFIED by count and corner location, exact leaf geometry INFERRED).
 */

export const MONAS_CENTRE = [-37, -909];

/** Outer edge of the paved ring: square of half-size 174 m with 45 degree cuts of 57 m legs at the diagonal mouths. */
export const PELATARAN_RING = { half: 174, chamfer: 57 };
/** Central lawn block around the tugu: rounded square, half-size 121 m, corner radius 25 m. */
export const CENTRAL_BLOCK = { half: 121, radius: 25 };
/** Paved west arm between the ring and Taman Air Mancur Pesona Monas. */
export const WEST_ARM_PLAZA = [[-318, -955], [-212, -955], [-212, -872], [-318, -872]];

/** Real OSM polygon of Taman Pandang Istana (w1160791201 / w1175573009) outside the NW Monas fence & SW of Silang NW. */
export const TAMAN_PANDANG_ID = 'w1160791201';
export const TAMAN_PANDANG_RING = Object.freeze([
  [-440.5, -1261.0], [-443.0, -1265.5], [-449.0, -1269.5], [-454.5, -1271.0],
  [-457.5, -1271.0], [-461.5, -1270.0], [-465.5, -1268.0], [-469.0, -1264.5],
  [-471.5, -1260.0], [-472.0, -1251.0], [-470.5, -1248.0], [-448.0, -1250.0],
  [-439.5, -1257.0],
]);
const _TAMAN_PANDANG_LOOP = [...TAMAN_PANDANG_RING, TAMAN_PANDANG_RING[0]];

/** OSM centrelines of the eight Silang Merdeka carriageways (two per diagonal). */
export const SILANG_CARRIAGEWAY_IDS = Object.freeze([
  'w256807112', 'w256807113', // Barat Laut
  'w256807115', 'w256807116', // Timur Laut
  'w256807117', 'w256807118', // Tenggara
  'w256807120', 'w1490835894', // Barat Daya
]);
export const SILANG_CARRIAGEWAY_W = 15;

export const FENCE = Object.freeze({
  kerbH: 0.3, kerbW: 0.38, panelH: 2.4, innerPanelH: 1.8,
  greenPostEvery: 2.25, whitePostEvery: 6.75,
  pierW: 0.82, pierH: 3.05, gateGapMin: 3.0, gateGapMax: 80.0,
});

/** Named public entrances (detik.com, Sep 2025) matched to open ends of the OSM perimeter fence. Pintu Barat Laut is
 *  listed by detik but the OSM fence is continuous there, so its position is UNKNOWN and no gate is built for it. */
export const MONAS_GATES = Object.freeze([
  { n: 'Pintu Barat Daya', at: [-461.5, -468.5] },
  { n: 'Pintu IRTI', at: [-316.5, -499.0] },
  { n: 'Pintu Tenggara', at: [339.0, -573.8] },
  { n: 'Pintu Timur Laut', at: [215.5, -1124.0] },
]);
export const MONAS_GATES_UNRESOLVED = Object.freeze(['Pintu Barat Laut']);

/** Octagon of the paved ring in JakSim metres, counter-clockwise in screen x/z. */
export function pelataranOctagon(c = MONAS_CENTRE, { half, chamfer } = PELATARAN_RING) {
  const [cx, cz] = c, h = half, k = chamfer;
  return [
    [cx - h + k, cz - h], [cx + h - k, cz - h], [cx + h, cz - h + k], [cx + h, cz + h - k],
    [cx + h - k, cz + h], [cx - h + k, cz + h], [cx - h, cz + h - k], [cx - h, cz - h + k],
  ];
}

export function inPelataranRing(x, z, pad = 0) {
  const dx = Math.abs(x - MONAS_CENTRE[0]), dz = Math.abs(z - MONAS_CENTRE[1]);
  const h = PELATARAN_RING.half + pad;
  return dx <= h && dz <= h && dx + dz <= 2 * PELATARAN_RING.half - PELATARAN_RING.chamfer + pad * 1.41421356;
}

export function inCentralBlock(x, z, pad = 0) {
  const dx = Math.abs(x - MONAS_CENTRE[0]), dz = Math.abs(z - MONAS_CENTRE[1]);
  const h = CENTRAL_BLOCK.half + pad, r = CENTRAL_BLOCK.radius;
  if (dx > h || dz > h) return false;
  const ex = dx - (h - r), ez = dz - (h - r);
  return ex <= 0 || ez <= 0 || Math.hypot(ex, ez) <= r;
}

export function inWestArmPlaza(x, z) {
  return x >= WEST_ARM_PLAZA[0][0] && x <= WEST_ARM_PLAZA[1][0] && z >= WEST_ARM_PLAZA[0][1] && z <= WEST_ARM_PLAZA[2][1];
}

const segDist = (px, pz, ax, az, bx, bz) => {
  const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L));
  return Math.hypot(px - ax - t * dx, pz - az - t * dz);
};

export function distToPolyline(x, z, p) {
  let d = Infinity;
  for (let i = 0; i + 1 < p.length; i++) d = Math.min(d, segDist(x, z, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]));
  return d;
}

export function pointInPoly(x, z, r) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i], [xj, zj] = r[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}

export function inTamanPandang(x, z, pad = 0) {
  if (pointInPoly(x, z, TAMAN_PANDANG_RING)) return true;
  return pad > 0 && distToPolyline(x, z, _TAMAN_PANDANG_LOOP) < pad;
}

export function distToMonasPerimeterFence(x, z, perimeter) {
  let d = Infinity;
  for (let i = 0; i < perimeter.length; i++) {
    const dd = distToPolyline(x, z, perimeter[i].p);
    if (dd < d) d = dd;
  }
  return d;
}

export function isSilangTreeClear(x, z, parkRing, perimeter, padFence = 5.5) {
  if (inPelataranRing(x, z, 4)) return false;
  if (parkRing && !pointInPoly(x, z, parkRing)) return false;
  if (perimeter?.length && distToMonasPerimeterFence(x, z, perimeter) < padFence) return false;
  if (inTamanPandang(x, z, 3.0)) return false;
  return true;
}

/**
 * Splits OSM fence ways (metres) into the Taman Monas perimeter, the inner tugu pelataran fence, and others.
 * `parkRing` is the Taman Monas area outline (w628537709); a perimeter way stays within 6 m of the inside.
 */
export function classifyMonasFences(fences, parkRing) {
  const perimeter = [], tugu = [], other = [];
  for (const f of fences) {
    const p = f.p;
    const nearTugu = p.every(([x, z]) => Math.hypot(x - MONAS_CENTRE[0], z - MONAS_CENTRE[1]) < 120);
    if (nearTugu) { tugu.push(f); continue; }
    const inside = p.every(([x, z]) => pointInPoly(x, z, parkRing) || distToPolyline(x, z, [...parkRing, parkRing[0]]) < 6);
    (inside ? perimeter : other).push(f);
  }
  return { perimeter, tugu, other };
}

/** Gate openings: free ends of the perimeter fence (touching no other way's vertex) paired with the nearest free end. */
export function findFenceGaps(perimeter, { gateGapMin, gateGapMax } = FENCE) {
  const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.6;
  const free = [];
  perimeter.forEach((f, i) => {
    for (const p of [f.p[0], f.p[f.p.length - 1]]) {
      if (!perimeter.some((g, j) => j !== i && g.p.some(q => near(p, q)))) free.push([i, p]);
    }
  });
  const gaps = [], used = new Set();
  for (let a = 0; a < free.length; a++) {
    if (used.has(a)) continue;
    let best = -1, bd = Infinity;
    for (let b = 0; b < free.length; b++) {
      if (b === a || used.has(b) || free[b][0] === free[a][0]) continue;
      const d = Math.hypot(free[a][1][0] - free[b][1][0], free[a][1][1] - free[b][1][1]);
      if (d < bd) { bd = d; best = b; }
    }
    if (best >= 0 && bd >= gateGapMin && bd <= gateGapMax) {
      used.add(a); used.add(best);
      const p = free[a][1], q = free[best][1], mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      const named = MONAS_GATES.find(g => Math.hypot(g.at[0] - mid[0], g.at[1] - mid[1]) < 16);
      gaps.push({ a: p, b: q, w: bd, mid, n: named ? named.n : null });
    }
  }
  return gaps;
}

/** Monas fence ways in metres, classified once per session and shared by the panel and hardware builders. */
export function monasFenceSet(ctx) {
  if (ctx.state.MONAS_FENCES) return ctx.state.MONAS_FENCES;
  const park = ctx.REC.a.find(a => a.id === 'w628537709');
  const fences = (ctx.DX.bar?.d || []).filter(b => b.k === 'fence').map(b => ({ src: b, p: ctx.pts2(b.p) }));
  const parkRing = park ? ctx.pts2(park.r[0]) : null;
  const set = parkRing ? classifyMonasFences(fences, parkRing) : { perimeter: [], tugu: [], other: fences };
  set.gaps = findFenceGaps(set.perimeter);
  set.srcSet = new Set([...set.perimeter, ...set.tugu].map(f => f.src));
  ctx.state.MONAS_FENCES = set;
  return set;
}

/** Rewrites the loaded OSM records for the park: paves the ring and west arm, widens the Silang carriageways. */
export function applyMonasParkPlan(REC, Qd) {
  const q = ring => ring.flatMap(([x, z]) => [Math.round(x / Qd), Math.round(z / Qd)]);
  if (!REC.a.some(a => a.id === 'monas_pelataran_ring')) {
    REC.a.push({ k: 'a', t: 'pv', id: 'monas_pelataran_ring', n: 'Pelataran Merdeka (Jl. Tugu Monas)', r: [q(pelataranOctagon())], generatedBy: 'monas-park-plan', sourceBasis: 'esri_world_imagery_z18_plus_osm_park_context' });
    REC.a.push({ k: 'a', t: 'pv', id: 'monas_west_arm', n: 'Pelataran Barat Monas', r: [q(WEST_ARM_PLAZA)], generatedBy: 'monas-park-plan', sourceBasis: 'esri_world_imagery_z18_plus_osm_park_context' });
  }
  const ids = new Set(SILANG_CARRIAGEWAY_IDS);
  for (const r of REC.r) if (ids.has(r.id)) r.w = SILANG_CARRIAGEWAY_W;
}
