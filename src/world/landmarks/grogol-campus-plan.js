/* Kyai Tapa, Trisakti and UNTAR grounds: pure data plus a pure planner fed with the OSM roads and buildings.
   VERIFIED (Street View Mar to May 2025): Trisakti wall is grey piers with white louvred openings over a sloped stone planter, Kyai Tapa
   runs between dense mature trees with a planted busway median, S. Parman has clipped two-tier hedges.
   VERIFIED (Google satellite 2026): weathered grey roofs, wooded west car park, lawn north of the UNTAR tower.
   INFERRED: exact fence line, single trees, hedges and furniture. */
export const TURF_Y = 0.185, APRON_Y = 0.21, LANE_Y = 0.25;
export const CAMPUS = {
  trisakti: [[-4238, -1826], [-4190, -1830.8], [-4120, -1838], [-4041, -1844.5], [-3968, -1850], [-3966, -1655], [-4310, -1641], [-4311, -1664], [-4309, -1685], [-4304.5, -1714], [-4296, -1744], [-4285, -1771], [-4276, -1789], [-4268, -1800.5], [-4252, -1815]],
  untar: [[-4310, -1641], [-3966, -1655], [-3966, -1583], [-4025, -1570.5], [-4104, -1564.5], [-4216, -1558], [-4293, -1553.5], [-4305, -1600]],
};
export const APRONS = [[-4181, -4049, -1770, -1694], [-4276, -4100, -1612, -1590], [-4268, -4246, -1800, -1774]];
export const FENCES = [
  [[-4297, -1740], [-4285, -1771], [-4276, -1789], [-4268, -1800.5], [-4252, -1815], [-4238, -1826], [-4190.8, -1830.6]],
  [[-4153.3, -1833.5], [-4120, -1838], [-4041, -1844.5], [-3968, -1850]],
  [[-4305.5, -1706], [-4304.5, -1714], [-4297, -1740]],
  [[-4306, -1638], [-4304, -1602]], [[-4302.5, -1580], [-4296, -1555]],
  [[-4293, -1553.5], [-4227, -1558], [-4216, -1558], [-4121, -1563], [-4104, -1564.5], [-4025, -1570.5]],
];
export const LANE = [[-4022, -1651.5], [-4115.5, -1648], [-4226, -1643.5], [-4293.5, -1641]];
export const GATES = { trisaktiWest: [-4308.5, -1671.8], untarWest: [-4303.5, -1591], untarSouth: [-4112.5, -1561.5] };
/* Ground already dressed by grogol-trisakti-untar.js and roxy-grogol.js */
export const DRESSED = [[-4250, -4221, -1786, -1724], [-4220, -4156, -1838, -1772], [-4269, -4251, -1773, -1757], [-4294, -4221, -1752, -1699], [-3960, -3868, -1866, -1726], [-3943, -3863, -1934, -1906], [-4292, -4226, -1608, -1556], [-4190, -4112, -1613, -1589], [-4320, -4298, -1705, -1660], [-4198, -4146, -1843, -1826], [-3592, -3540, -1883, -1800], [-3532, -3490, -1886, -1810], [-3483, -3412, -1891, -1820], [-3412, -3350, -1893, -1770], [-3310, -3222, -1893, -1780], [-3712, -3594, -1873, -1756], [-3760, -3718, -1872, -1800], [-3815, -3778, -1874, -1820], [-4132, -4107, -1846, -1838], [-3695, -3684, -1957, -1943], [-3630, -3615, -1962, -1947], [-3549, -3532, -1967, -1951], [-3517, -3479, -1969, -1953], [-3830, -3745, -1872, -1845]];
const GROGOL = { x: [-4330, -3190], z: [-1978, -1545] }, ZONE = GROGOL;

export const inPoly = (W, x, z) => { let c = false; for (let i = 0, j = W.length - 1; i < W.length; j = i++) { const [xi, zi] = W[i], [xj, zj] = W[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
/* Same answer as polys.some(W => inPoly(W, x, z)) without testing every polygon. inPoly can only be true inside a
   polygon's closed bounding box (outside it no edge straddles z, or x is past every crossing, or the crossings pair up),
   so only polygons whose box covers the query cell are tested. Polygons with a non-finite box are always tested.
   strict: also require the point to lie strictly inside the box, matching callers that pre-filter with an open box. */
export function polyIndex(polys, C = 32, strict = false) {
  const grid = new Map(), always = [], key = (i, j) => i * 1048576 + j;
  for (const W of polys) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const p of W) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1]; }
    // A NaN vertex makes Math.min/Math.max boxes NaN, which an open-box caller never enters.
    const hasNaN = W.some(p => p[0] !== p[0] || p[1] !== p[1]), e = [x0, x1, z0, z1, W, hasNaN];
    if (hasNaN || !(Number.isFinite(x0) && Number.isFinite(x1) && Number.isFinite(z0) && Number.isFinite(z1))) { always.push(e); continue; }
    for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(z0 / C); j <= Math.floor(z1 / C); j++) { const k = key(i, j); (grid.get(k) || grid.set(k, []).get(k)).push(e); }
  }
  return (x, z) => {
    const box = strict ? (e => x > e[0] && x < e[1] && z > e[2] && z < e[3]) : (e => x >= e[0] && x <= e[1] && z >= e[2] && z <= e[3]);
    for (const e of always) if ((!strict || (!e[5] && box(e))) && inPoly(e[4], x, z)) return true;
    // A NaN query cannot be cell-keyed (and an open box rejects it anyway); scan so the answer still matches.
    if (!(x === x && z === z)) return !strict && polys.some(W => inPoly(W, x, z));
    const cell = grid.get(key(Math.floor(x / C), Math.floor(z / C)));
    if (cell) for (const e of cell) if (box(e) && inPoly(e[4], x, z)) return true;
    return false;
  };
}
const inRect = (R, x, z, m = 0) => x > R[0] - m && x < R[1] + m && z > R[2] - m && z < R[3] + m;
const hash = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz); };

/* Distance lookups over nearby segments; roads subtract their half width */
export function clearance(roads, blds, ZONE = GROGOL) {
  const C = 24, grid = new Map(), key = (i, j) => i * 4096 + j, R = 24;
  const add = (a, b, w, isB) => {
    const x0 = Math.min(a[0], b[0]) - R, x1 = Math.max(a[0], b[0]) + R, z0 = Math.min(a[1], b[1]) - R, z1 = Math.max(a[1], b[1]) + R;
    if (x1 < ZONE.x[0] - 40 || x0 > ZONE.x[1] + 40 || z1 < ZONE.z[0] - 40 || z0 > ZONE.z[1] + 40) return;
    for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(z0 / C); j <= Math.floor(z1 / C); j++) { const k = key(i, j); (grid.get(k) || grid.set(k, []).get(k)).push([a, b, w, isB]); }
  };
  for (const r of roads) for (let i = 1; i < r.l.length; i++) add(r.l[i - 1], r.l[i], r.w / 2, false);
  const near = blds.filter(l => l.some(p => p[0] > ZONE.x[0] - 60 && p[0] < ZONE.x[1] + 60 && p[1] > ZONE.z[0] - 60 && p[1] < ZONE.z[1] + 60));
  for (const l of near) l.forEach((a, i) => add(a, l[(i + 1) % l.length], 0, true));
  const inBld = polyIndex(near, 32, true);
  const gap = (x, z, isB) => { let d = R; for (const [a, b, w, t] of grid.get(key(Math.floor(x / C), Math.floor(z / C))) || []) if (t === isB) d = Math.min(d, segD(x, z, a, b) - w); return d; };
  return { road: (x, z) => gap(x, z, false), bld: (x, z) => inBld(x, z) ? -1 : gap(x, z, true) };
}

/* roads: {w, c, n, l}; blds: outer rings */
export function planStreets(roads, blds) {
  const K = clearance(roads, blds), trees = [], hedges = [], cells = new Map();
  const spaced = (x, z, d) => { const i = Math.floor(x / 8), j = Math.floor(z / 8); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const t of cells.get(`${i + a},${j + b}`) || []) if (Math.hypot(t[0] - x, t[1] - z) < d) return false; return true; };
  const zone = (x, z) => x > ZONE.x[0] && x < ZONE.x[1] && z > ZONE.z[0] && z < ZONE.z[1];
  const plant = (x, z, sp, sc, mode) => { trees.push([+x.toFixed(2), +z.toFixed(2), sp, sc, mode]); const k = `${Math.floor(x / 8)},${Math.floor(z / 8)}`; (cells.get(k) || cells.set(k, []).get(k)).push([x, z]); };
  const free = (x, z) => zone(x, z) && !DRESSED.some(R => inRect(R, x, z, 1));
  /* Street rows first, then hedges between neighbouring trees */
  for (const r of roads) {
    const bus = r.c === 'busway';
    if (!(bus || /primary|trunk|tertiary/.test(r.c) || /Taman S\. Parman/.test(r.n || ''))) continue;
    for (const s of [-1, 1]) { let left = 4; for (let i = 1; i < r.l.length; i++) {
      const [a, b] = [r.l[i - 1], r.l[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!L) continue;
      const tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L, off = s * (r.w / 2 + (bus ? 2.4 : 3.8));
      let t = left;
      for (; t < L; t += 9) {
        const x = a[0] + tx * t - tz * off, z = a[1] + tz * t + tx * off;
        if (!free(x, z) || K.road(x, z) < (bus ? 1.3 : 2) || K.bld(x, z) < 3 || !spaced(x, z, 7)) continue;
        const h = hash(x, z);
        plant(x, z, bus ? (h < 0.5 ? 'tabebuya' : 'glodokan') : h < 0.6 ? 'angsana' : h < 0.92 ? 'mahoni' : 'tabebuya_yel', bus ? 0.75 : 0.95, 4);
        const hx = x + tx * 4.5, hz = z + tz * 4.5;
        if ([-2.6, 0, 2.6].every(q => free(hx + tx * q, hz + tz * q) && K.road(hx + tx * q, hz + tz * q) > 1.1 && K.bld(hx + tx * q, hz + tz * q) > 1.2)) hedges.push([+hx.toFixed(2), +hz.toFixed(2), Math.atan2(tz, tx), hedges.length]);
      }
      left = t - L;
    } }
  }
  /* Leftover open ground */
  for (let x = ZONE.x[0]; x < ZONE.x[1]; x += 7) for (let z = ZONE.z[0]; z < ZONE.z[1]; z += 7) {
    const h = hash(x, z), px = x + (h - 0.5) * 4, pz = z + (hash(z, x) - 0.5) * 4, campus = inPoly(CAMPUS.trisakti, px, pz) || inPoly(CAMPUS.untar, px, pz);
    if (!free(px, pz) || APRONS.some(R => inRect(R, px, pz)) || K.road(px, pz) < 2 || K.bld(px, pz) < 3.2 || !spaced(px, pz, campus ? 6.5 : 8)) continue;
    if (hash(px, pz) > (campus ? 0.8 : 0.28)) continue;
    plant(px, pz, h < 0.3 ? 'mahoni' : h < 0.5 ? 'ketapang_tier' : h < 0.68 ? 'angsana' : h < 0.76 ? 'tabebuya' : h < 0.93 ? 'palem' : 'tabebuya_yel', 0.6 + h * 0.3, 2);
  }
  return { trees, hedges, fences: FENCES.flatMap(l => fenceRuns(l, K)) };
}

/* Splits a fence line wherever a road or building interrupts it */
export function fenceRuns(line, K) {
  const out = []; 
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), at = t => [a[0] + (b[0] - a[0]) * t / L, a[1] + (b[1] - a[1]) * t / L];
    let from = null;
    for (let t = 0; t <= L + 0.5; t += 0.5) {
      const q = Math.min(t, L), [x, z] = at(q), ok = t <= L + 0.49 && K.road(x, z) > 1.6 && K.bld(x, z) > 0.8;
      if (ok && from === null) from = q;
      if ((!ok || q >= L) && from !== null) { const to = ok ? q : Math.max(from, q - 0.5); if (to - from > 2) out.push([at(from), at(to)]); from = null; }
    }
  }
  return out;
}
