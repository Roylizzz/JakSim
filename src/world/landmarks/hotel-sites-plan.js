/* Researched hotel sites outside Bundaran HI. Footprints and positions come from OSM; storeys, roof
   programme, balconies and signage come from the sources cited in docs/research/hotel-sites.md.
   The frontage solver is pure (no three.js) so tests can run it against the compiled atlases. */

export const SIDEWALK_M = 2.4;

/* Address frontage of a footprint: the edge whose outward ray meets the asphalt of the named address road
   first, with no other building in between. `status` is VERIFIED when the road name matches the address,
   INFERRED when only the nearest drivable road was found. */
export function hotelFrontage(ring, roads, opts = {}) {
  return frontageOn(ring, roads, opts, true) || frontageOn(ring, roads, opts, false);
}

/* `street` false falls back to the site's own service drive: towers set deep inside a compound. */
function frontageOn(ring, roads, { road = null, nameOf = () => '', blocked = () => false, minL = 6, reach = 48 }, streetOnly) {
  const n = ring.length;
  let cx = 0, cz = 0;
  for (const [x, z] of ring) { cx += x / n; cz += z / n; }
  const street = { driveOnly: true, excludeService: streetOnly, maxDist: 6 };
  const service = { driveOnly: true, maxDist: 6 };
  const asphalt = (x, z) => roads.minGroundEdgeClearance(x, z, street) <= 0;
  let best = null;
  for (let k = 0; k < n; k++) {
    const a = ring[k], b = ring[(k + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < minL) continue;
    const t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    let nx = t[1], nz = -t[0];
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
    let gap = Infinity, hitAt = null, drive = Infinity;
    for (const f of [0.3, 0.5, 0.7]) {
      const px = a[0] + (b[0] - a[0]) * f, pz = a[1] + (b[1] - a[1]) * f;
      for (let d = 0.5; d <= reach; d += 0.5) {
        const x = px + nx * d, z = pz + nz * d;
        if (d > 1 && blocked(x, z)) break;
        if (d < drive && roads.minGroundEdgeClearance(x, z, service) <= 0) drive = d;
        if (asphalt(x, z)) { if (d < gap) { gap = d; hitAt = [x, z]; } break; }
      }
    }
    if (!hitAt) continue;
    const hit = roads.queryGroundRoad(hitAt[0], hitAt[1], street);
    if (!hit) continue;
    const name = nameOf(hit.roadId) || '';
    const matched = !!(road && road.test(name));
    const parallel = Math.abs(hit.tx * t[0] + hit.tz * t[1]);
    const score = (matched ? 1000 : 0) + (hit.isArterial ? 40 : 0) + Math.min(l, 60) + parallel * 20 - gap * 0.6;
    if (!best || score > best.score) {
      best = { score, a, b, l, t, n: [nx, nz], mid: [mx, mz], gap, drive: drive < gap ? drive : null, roadId: hit.roadId, roadName: name, cls: hit.cls, hw: hit.hw, matched, street: streetOnly, status: matched ? 'VERIFIED' : 'INFERRED' };
    }
  }
  return best;
}

/* Arrival layout on a frontage. u runs along the edge from `a`, v outward from the wall. Every prop is
   checked against asphalt and other buildings; what does not fit is dropped, never squeezed. */
export function hotelArrival(front, roads, { blocked = () => false, entryAt = 0.5, porte = true, totem = true, flags = 3, gate = null } = {}) {
  const { a, t, n, l, gap } = front;
  const at = (u, v) => [a[0] + t[0] * u + n[0] * v, a[1] + t[1] * u + n[1] * v];
  const drive = { driveOnly: true, maxDist: 8 };
  const clear = (u, v, pad = 0.6) => { const [x, z] = at(u, v); return roads.minGroundEdgeClearance(x, z, drive) > pad && !blocked(x, z); };
  const rectClear = (u0, u1, v0, v1, pad) => {
    for (let i = 0; i <= 6; i++) for (let j = 0; j <= 3; j++) if (!clear(u0 + (u1 - u0) * i / 6, v0 + (v1 - v0) * j / 3, pad)) return false;
    return true;
  };
  const depth = Math.max(0, gap - SIDEWALK_M);
  const out = { depth, entry: null, paving: null, totem: null, flags: [], satpam: null, drives: [], planters: [], gate: null };

  let u0 = 0.4, u1 = l - 0.4;
  while (u1 - u0 > 6 && !rectClear(u0, u1, 0.2, Math.max(0.6, depth - 0.2), 0.3)) { u0 += 1; u1 -= 1; }
  if (depth >= 1.2 && u1 - u0 > 6) out.paving = { u0, u1, v0: 0, v1: depth };

  const spanW = Math.min(18, Math.max(8, l * 0.36));
  /* A porte-cochere deck may span the site's own drive; only its columns must stand on paving. Without room
     for columns, a cantilevered canopy stops short of any asphalt. Entry slides along the edge from entryAt. */
  const drv = front.drive;
  const cols = (u, d) => (spanW > 14 ? [-0.42, 0, 0.42] : [-0.42, 0.42]).every(k => clear(u + k * spanW, d - 0.55, 0.85));
  const slots = [];
  for (let u = 4; u <= Math.max(4, l - 4); u += 1) slots.push(u);
  slots.sort((p, q) => Math.abs(p - l * entryAt) - Math.abs(q - l * entryAt));
  const depths = [Math.min(9, depth - 2.2), drv != null ? drv + 7.5 : 0, drv != null ? drv + 6 : 0].filter(d => d >= 4 && d <= depth - 1 && d <= 11);
  if (porte && depth >= 8) {
    for (const u of slots) { const d = depths.find(dd => cols(u, dd)); if (d) { out.entry = { kind: 'porte', u, spanW, projD: d }; break; } }
  }
  if (!out.entry) {
    const cap = drv != null && drv > 1.2 ? drv - 0.4 : Infinity;
    const projD = Math.min(4.2, cap, Math.max(1.4, Math.min(depth - 0.6, gap - 1.2)));
    const w = Math.min(10, Math.max(4, l * 0.4));
    if (projD >= 0.9) for (const u of slots) if (rectClear(u - w / 2, u + w / 2, 0.3, projD, 0.3)) { out.entry = { kind: 'canopy', u, spanW: w, projD }; break; }
  }
  const uE = out.entry ? out.entry.u : l * entryAt;
  if (out.entry?.kind === 'porte') {
    for (const s of [-1, 1]) {
      const u = uE + s * (out.entry.spanW / 2 + 2.4);
      if (u > 2 && u < l - 2 && clear(u, depth + 0.6, 0.2)) out.drives.push({ u, w: 4.2, posts: [-1, 1].filter(su => clear(u + su * 2.45, depth - 0.4, 0.4)) });
    }
  }
  const vSign = depth - 1.1;
  if (totem && depth >= 3.2) {
    for (const u of [l * 0.12 + 1.5, l * 0.88 - 1.5, -3, l + 3, 1.5, l - 1.5]) {
      if (out.entry && Math.abs(u - out.entry.u) < out.entry.spanW / 2 + 3.5) continue;
      if (out.drives.some(d => Math.abs(u - d.u) < d.w / 2 + 1.6)) continue;
      if (rectClear(u - 1.2, u + 1.2, vSign - 0.6, vSign + 0.6, 0.6)) { out.totem = { u, v: vSign }; break; }
    }
  }
  if (flags && out.totem && depth >= 4.5) {
    const dir = out.totem.u < l / 2 ? 1 : -1;
    for (let i = 1; i <= flags; i++) {
      const u = out.totem.u + dir * (1.9 + i * 1.6);
      if (u > 1 && u < l - 1 && clear(u, vSign, 0.8) && !out.drives.some(d => Math.abs(u - d.u) < d.w / 2 + 0.8)) out.flags.push({ u, v: vSign });
    }
  }
  if (out.drives.length && depth >= 6) {
    const d = out.drives[0], u = d.u + (d.u < uE ? -1 : 1) * (d.w / 2 + 1.4);
    if (u > 1.5 && u < l - 1.5 && rectClear(u - 1, u + 1, depth - 2.4, depth - 0.4, 0.5)) out.satpam = { u, v: depth - 1.4 };
  }
  /* Gate pavilion at the property line (Kartika Chandra's tiled gapura): four posts on paving, roof may span the drive. */
  if (gate && depth >= 9) {
    const w = gate.w ?? 9, d = gate.d ?? 5, v = depth - d / 2 - 0.6;
    for (const u of [uE, ...slots]) {
      if ([-1, 1].every(su => [-1, 1].every(sv => clear(u + su * (w / 2 - 0.4), v + sv * (d / 2 - 0.4), 0.9)))) { out.gate = { u, v, w, d }; break; }
    }
  }
  if (depth >= 2.4) {
    const taken = [out.entry && [out.entry.u - out.entry.spanW / 2 - 1, out.entry.u + out.entry.spanW / 2 + 1], ...out.drives.map(d => [d.u - d.w / 2 - 0.6, d.u + d.w / 2 + 0.6]),
      out.totem && [out.totem.u - 1.6, out.totem.u + 1.6], out.gate && [out.gate.u - out.gate.w / 2 - 0.6, out.gate.u + out.gate.w / 2 + 0.6], out.satpam && [out.satpam.u - 1.4, out.satpam.u + 1.4], ...out.flags.map(f => [f.u - 0.5, f.u + 0.5])].filter(Boolean);
    let s = (out.paving?.u0 ?? 1) + 0.6;
    const end = (out.paving?.u1 ?? l - 1) - 0.6, v = depth - 0.55;
    const free = (x0, x1) => !taken.some(([p, q]) => x1 > p && x0 < q);
    while (s + 2 < end) {
      let e = s;
      while (e + 0.5 < end && free(s, e + 0.5) && clear(e + 0.5, v, 0.5)) e += 0.5;
      if (e - s >= 2) out.planters.push({ u0: s, u1: e, v });
      s = e + 1;
    }
  }
  out.at = at;
  return out;
}

/* Point-in-footprint test over neighbouring buildings, excluding the hotel's own parts. */
/* Projected rings with their bounds, per projection, so each hotel site does not re-project the whole city. */
const _ringCache = new WeakMap();
function projectedRing(ringOf, raw) {
  let byRaw = _ringCache.get(ringOf);
  if (!byRaw) _ringCache.set(ringOf, byRaw = new WeakMap());
  let e = byRaw.get(raw);
  if (!e) {
    const ring = ringOf(raw);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of ring) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    byRaw.set(raw, e = { ring, x0, x1, z0, z1 });
  }
  return e;
}

export function neighbourBlocker(buildings, ringOf, centre, ownIds, radius = 120) {
  const rings = [];
  for (const b of buildings || []) {
    if (ownIds.has(b.id) || !(b.r?.[0]?.length >= 6)) continue;
    const e = projectedRing(ringOf, b.r[0]);
    if (e.x1 <= centre[0] - radius || e.x0 >= centre[0] + radius || e.z1 <= centre[1] - radius || e.z0 >= centre[1] + radius) continue;
    const ring = e.ring;
    if (!ring.some(([x, z]) => Math.abs(x - centre[0]) < radius && Math.abs(z - centre[1]) < radius)) continue;
    rings.push(ring);
  }
  return (x, z) => rings.some(p => {
    let c = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [xi, zi] = p[i], [xj, zj] = p[j];
      if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
    }
    return c;
  });
}

/* Slice of a ring between u0..u1 along unit axis `ax` from origin `o` (Sutherland-Hodgman on two half-planes). */
export function clipRingU(ring, o, ax, u0, u1) {
  const u = p => (p[0] - o[0]) * ax[0] + (p[1] - o[1]) * ax[1];
  const cut = (pts, keep, edge) => {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], ia = keep(u(a)), ib = keep(u(b));
      if (ia) out.push(a);
      if (ia !== ib) { const t = (edge - u(a)) / (u(b) - u(a)); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    return out;
  };
  return cut(cut(ring, x => x >= u0, u0), x => x <= u1, u1);
}

/* Shell ownership: pure literal, copied alone by the ?curation-only split. Heights are the researched storey
   counts (docs/research/hotel-sites.md); where no storey count was found the mapped height is kept. */
export const HOTEL_SITES_CURATION = {
  w1282469318: { n: 'Mercure Jakarta Gatot Subroto', h: 124, st: 3, t: 'hotel', own: true, note: 'Mercure Jakarta Gatot Subroto (30 lantai, 2019): menara kaca dua blok dengan lantai amenitas terbuka di antaranya (foto Commons Feb 2025).' },
  w482135257: { n: 'Hotel Kartika Chandra', h: 42, st: 3, t: 'hotel', own: true, note: 'Hotel Kartika Chandra (1970, 11 lantai): dinding salem, lis genteng bertingkat, gapura genteng di Jl. Gatot Subroto (foto Commons 2012, 2022).' },
  w482135255: { n: 'Kompleks Kartika Chandra', h: 24, st: 3, t: 'hotel', own: true, note: 'Blok rendah kompleks Kartika Chandra (Hollywood XXI, Medika Plaza), atap genteng.' },
  w482135253: { n: 'favehotel Gatot Subroto', h: 27, st: 3, t: 'hotel', own: true, note: 'favehotel Gatot Subroto (8 lantai, 2013) di dalam kompleks Kartika Chandra, Jl. Matriks.' },
  w119540851: { n: 'Hotel Maharadja', h: 34.2, st: 3, t: 'hotel', own: true, note: 'Hotel Maharadja, Jl. Kapten Tendean 1: slab neoklasik krem 8 lantai di atas podium granit 2 lantai, papan HOTEL MAHARADJA di atap (foto Commons).' },
  w655687746: { n: 'Le Méridien Jakarta', h: 78.4, st: 3, t: 'hotel', own: true, note: 'Le Méridien Jakarta, Jl. Jend. Sudirman Kav. 18-20 (1992): slab mint dengan jendela bay biru, inti depan bertuliskan Le MERIDIEN (foto Commons Agustus 2026).' },
  w655687749: { n: 'Le Méridien Jakarta · Sayap Barat', h: 72, st: 3, t: 'hotel', own: true, note: 'Sayap barat Le Méridien Jakarta (Srikandi Room menurut Overture).' },
  w655687744: { n: 'Le Méridien Jakarta · Annexe', h: 63, st: 3, t: 'hotel', own: true, note: 'Menara annexe Le Méridien Jakarta (sumber menyebut annexe 22 lantai; tinggi terpetakan dipertahankan).' },
  w396809779: { n: 'Four Seasons Hotel Jakarta', h: 91, st: 3, t: 'hotel', own: true, note: 'Four Seasons Hotel Jakarta, Capital Place (2016): menara kaca 20 lantai rancangan Pelli Clarke Pelli, sekitar 91 m.' },
  w660496976: { n: 'Manhattan Hotel Jakarta', h: 120, st: 3, t: 'hotel', own: true, note: 'Manhattan Hotel Jakarta, Jl. Prof. Dr. Satrio (31 lantai, 120 m menurut CTBUH): infinity pool dan bar di atap.' },
  w460901031: { n: 'Manhattan Hotel Jakarta · Podium', h: 24, st: 3, t: 'hotel', own: true, note: 'Podium Manhattan Hotel menghadap Jl. Prof. Dr. Satrio.' },
  w243873184: { n: 'Fraser Place Setiabudi Jakarta', h: 98, st: 3, t: 'hotel', own: true, note: 'Fraser Place Setiabudi (31 lantai, 2016), Jl. Setiabudi Selatan Raya 2: kolam renang luar di taman.' },
  w229773651: { n: 'Ascott Sudirman Jakarta', h: 171, st: 3, t: 'hotel', own: true, note: 'Ascott Sudirman Jakarta, Ciputra World 2 (2021): menara 171 m, infinity pool di atap.' },
  w501899731: { n: 'Somerset Sudirman Jakarta', h: 112, st: 3, t: 'hotel', own: true, note: 'Somerset Sudirman Jakarta di Sudirman Hill Residences, Jl. Karet Pasar Baru Barat V.' },
  w229124388: { n: 'Swiss-Belresidences Rasuna Epicentrum', h: 112, st: 3, t: 'hotel', own: true, note: 'Swiss-Belresidences Rasuna Epicentrum (2019): kamar dengan balkon pribadi.' },
  w485291134: { n: 'Fraser Residence Menteng Jakarta', h: 59.5, st: 3, t: 'hotel', own: true, note: 'Fraser Residence Menteng (20 lantai, 2013), Jl. Menteng Raya.' },
  w156830044: { n: 'Amaris Hotel Tendean', h: 60, st: 3, t: 'hotel', own: true, note: 'Amaris Hotel Tendean (18 lantai, 2012), Jl. Kapten P. Tendean 11.' },
  w485992338: { n: 'Horison Ultima Menteng Jakarta', h: 42, st: 3, t: 'hotel', own: true, note: 'Horison Ultima Menteng, Jl. Menteng Raya 33 (2023): hotel bergaya klasik dengan kolam renang di rooftop.' },
  w121129296: { n: 'Oakwood Suites Kuningan Jakarta', h: 27, st: 3, t: 'hotel', own: true, note: 'Oakwood Suites Kuningan (8 lantai, 1995), Jl. Setiabudi Utara Raya 5.' },
};

const MERCURE_H = 124, MERIDIEN_H = 78.4;

/* Build specs. `status` per site: VERIFIED where a dated photo or official source shows the element, INFERRED
   where the element follows the evidence only by typology (canopy and totem placement on a matched frontage). */
export const HOTEL_SITES = [
  { id: 'w1282469318', region: 'south', status: 'VERIFIED massing (Commons 2025-02-14)', road: 'Gatot Subroto', H: MERCURE_H, floorH: 3.9,
    tower: { wall: 'slate', trim: 'charcoal', glass: 'silver', grid: 'curtain', bayW: 1.8 }, crown: { h: 3.6, glass: true },
    tiers: [{ y1: 62.4, terrace: { pool: { L: 12, W: 4.5 } } }, { y1: 70.2, recess: true, clip: [0, 0.72] }, { y1: MERCURE_H - 3.6, clip: [0, 0.72], screen: 0.55 }],
    sign: { text: 'MERCURE', hex: 0xe4cf9a, crown: false }, totem: { text: 'MERCURE', hex: 0xe4cf9a }, flags: 3 },
  { id: 'w482135257', region: 'south', status: 'VERIFIED (Commons 2012-06-28, 2022-06-01)', road: 'Gatot Subroto', H: 42, floorH: 3.4,
    tower: { wall: 'salmon', trim: 'white', glass: 'grey', grid: 'punched', bayW: 3.2, recess: 0.45 }, crown: { h: 2.6, cap: 'hip', capH: 3.4 },
    tileBands: { every: 3, out: 1.2 }, sign: { text: 'KARTIKA CHANDRA', hex: 0xd4a94a, charH: 1.7 }, porte: false, gate: { w: 10, d: 6 },
    totem: { kind: 'monument', mark: 'KC', text: 'HOTEL\nKARTIKA CHANDRA', hex: 0xd4a94a }, flags: 3,
    parts: [{ id: 'w482135255', h: 24, floors: 5, grid: 'punched', cap: 'hip', capH: 2.6 }], near: ['w482135253', 'w482135259'] },
  { id: 'w482135253', region: 'south', status: 'INFERRED facade; storeys from listing', road: 'Matriks|Gatot Subroto', H: 27, floorH: 3.2,
    tower: { wall: 'white', trim: 'grey', glass: 'grey', grid: 'punched', bayW: 3.0 }, sign: { text: 'favehotel', hex: 0xd6247a, crown: false }, totem: { text: 'favehotel', hex: 0xd6247a }, flags: 0,
    near: ['w482135257', 'w482135255'] },
  { id: 'w119540851', region: 'south', status: 'VERIFIED (Commons photo)', road: 'Tendean', H: 34.2, floorH: 3.25,
    podium: { h: 8.4, floors: 2, inset: 3, wall: 'granitePink', grid: 'punched', bayW: 4.2, garden: true },
    tower: { wall: 'cream', trim: 'white', glass: 'green', grid: 'punched', bayW: 3.0, accentEvery: 3, pierW: 0.8, recess: 0.45 },
    crown: { h: 1.6, cornice: true, balustrade: true }, roofBlocks: [{ at: [0.02, 0.24], h: 4.2, cap: true }, { at: [0.7, 0.92], h: 4.2, cap: true }],
    sign: { text: 'HOTEL MAHARADJA', hex: 0xffffff, standing: true, charH: 1.3 }, antennas: 3, porte: false, flags: 0 },
  { id: 'w655687746', region: 'south', status: 'VERIFIED (Commons 2026-08)', road: 'Sudirman', H: MERIDIEN_H, floorH: 3.4,
    tower: { wall: 'mint', trim: 'white', glass: 'blue', grid: 'punched', bayW: 3.4, recess: 0.45, pierW: 0.9 }, crown: { h: 2.4 },
    core: { w: 11, out: 2.5, depthIn: 4, extra: 6, text: 'Le MERIDIEN', hex: 0x2a2c30, charH: 1.5 },
    sign: { text: 'Le MERIDIEN', hex: 0x2a2c30, crown: false }, totem: { text: 'Le MERIDIEN', hex: 0xffffff }, flags: 3, near: ['w655687749', 'w655687744'] },
  { id: 'w655687749', region: 'south', status: 'VERIFIED palette; wing role from Overture', road: 'Sudirman|Mas Mansyur', H: 72, floorH: 3.4, arrival: false,
    tower: { wall: 'mint', trim: 'white', glass: 'blue', grid: 'punched', bayW: 3.4, recess: 0.45, pierW: 0.9 }, crown: { h: 2.4 }, sign: null, near: ['w655687746', 'w655687744'] },
  { id: 'w655687744', region: 'south', status: 'VERIFIED palette (Commons 2026-08)', road: 'Sudirman', H: 63, floorH: 3.4, arrival: false,
    tower: { wall: 'mint', trim: 'white', glass: 'blue', grid: 'punched', bayW: 3.4, recess: 0.45, pierW: 0.9 }, crown: { h: 3.4, glass: true }, roofBlocks: [{ at: [0.3, 0.7], h: 2.6, inset: 2, cap: true }],
    sign: null, near: ['w655687746', 'w655687749'] },
  { id: 'w396809779', region: 'south', status: 'VERIFIED storeys and height (Forbes, Four Seasons press); facade INFERRED glass', road: 'Gatot Subroto', H: 91, floorH: 4.2,
    tower: { wall: 'grey', trim: 'slate', glass: 'silver', grid: 'curtain', bayW: 1.6 }, crown: { h: 5, glass: true },
    sign: { text: 'FOUR SEASONS', hex: 0xf2efe6, crown: false }, totem: { text: 'FOUR SEASONS', hex: 0xf2efe6 }, flags: 3 },
  { id: 'w460901031', region: 'south', status: 'VERIFIED address; podium facade INFERRED', road: 'Satrio', H: 24, floorH: 4.6,
    tower: { wall: 'grey', trim: 'charcoal', glass: 'blue', grid: 'ribbon', bayW: 6 }, crown: { h: 2 }, roof: { garden: true },
    sign: { text: 'MANHATTAN HOTEL', hex: 0xf2efe6, crown: false }, totem: { text: 'MANHATTAN\nHOTEL', hex: 0xf2efe6 }, flags: 3, near: ['w660496976'] },
  { id: 'w660496976', region: 'south', status: 'VERIFIED storeys, height, rooftop pool and bar (CTBUH, listings)', road: 'Satrio', H: 120, floorH: 3.7, arrival: false,
    tower: { wall: 'grey', trim: 'charcoal', glass: 'blue', grid: 'ribbon', bayW: 3.6 }, crown: { h: 4 }, roof: { pool: true, bar: true, poolL: 14, poolW: 5 },
    sign: { text: 'MANHATTAN', hex: 0xf2efe6, crown: false }, near: ['w460901031'] },
  { id: 'w243873184', region: 'south', status: 'VERIFIED storeys, garden pool (listings); balconies weak (one listing)', road: 'Setiabudi Selatan', H: 98, floorH: 3.1,
    tower: { wall: 'white', trim: 'grey', glass: 'grey', grid: 'punched', bayW: 3.4 }, balcony: { faces: 'long', from: 3, d: 1.2 }, groundPool: { L: 18, W: 7 },
    sign: { text: 'FRASER PLACE', hex: 0xf2efe6, crown: false }, totem: { text: 'FRASER PLACE', hex: 0xf2efe6 }, flags: 2 },
  { id: 'w229773651', region: 'south', status: 'VERIFIED height (CTBUH CW2 residential), rooftop infinity pool (listing)', road: 'Satrio', H: 171, floorH: 3.85,
    tower: { wall: 'grey', trim: 'slate', glass: 'silver', grid: 'curtain', bayW: 1.8 }, crown: { h: 5, glass: true }, roof: { pool: true, poolL: 20, poolW: 5 },
    sign: { text: 'ASCOTT', hex: 0xf2efe6, crown: false }, flags: 0 },
  { id: 'w501899731', region: 'south', status: 'VERIFIED identity and address; facade INFERRED', road: 'Karet Pasar Baru', H: 112, floorH: 3.4,
    tower: { wall: 'white', trim: 'grey', glass: 'grey', grid: 'punched', bayW: 3.4 }, sign: { text: 'SOMERSET', hex: 0xf2efe6, crown: false }, flags: 0 },
  { id: 'w229124388', region: 'central', status: 'VERIFIED private balconies (official); 37 storeys from one listing', road: 'Epicentrum|Muria|Rasuna', H: 112, floorH: 3.0,
    tower: { wall: 'white', trim: 'grey', glass: 'grey', grid: 'punched', bayW: 3.4 }, balcony: { faces: 'long', from: 6, d: 1.3 },
    sign: { text: 'SWISS-BELRESIDENCES', hex: 0xd2232a, crown: false }, flags: 0 },
  { id: 'w485291134', region: 'central', status: 'VERIFIED storeys (listing); facade INFERRED', road: 'Menteng Raya', H: 59.5, floorH: 2.95,
    tower: { wall: 'white', trim: 'grey', glass: 'grey', grid: 'punched', bayW: 3.4 }, sign: { text: 'FRASER RESIDENCE', hex: 0xf2efe6, crown: false },
    totem: { text: 'FRASER\nRESIDENCE', hex: 0xf2efe6 }, flags: 2 },
  { id: 'w156830044', region: 'south', status: 'VERIFIED storeys (listing); facade INFERRED', road: 'Tendean', H: 60, floorH: 3.1,
    tower: { wall: 'white', trim: 'grey', glass: 'grey', grid: 'punched', bayW: 3.0 }, sign: { text: 'AMARIS HOTEL', hex: 0x8dc63f, crown: false },
    totem: { text: 'AMARIS\nHOTEL', hex: 0x8dc63f }, flags: 0 },
  { id: 'w485992338', region: 'central', status: 'VERIFIED classic style and rooftop pool (Koran Jakarta 2023-09-09)', road: 'Menteng Raya', H: 42, floorH: 3.3,
    tower: { wall: 'cream', trim: 'white', glass: 'green', grid: 'punched', bayW: 3.0, accentEvery: 3, pierW: 0.8 }, crown: { h: 1.8, cornice: true, balustrade: true },
    roof: { pool: true, poolL: 12, poolW: 4.5 }, sign: { text: 'HORISON ULTIMA', hex: 0xd4a94a, crown: false }, flags: 0 },
  { id: 'w121129296', region: 'south', status: 'VERIFIED storeys (listing); facade INFERRED', road: 'Setiabudi Utara', H: 27, floorH: 3.2,
    tower: { wall: 'cream', trim: 'white', glass: 'grey', grid: 'punched', bayW: 3.2 }, sign: { text: 'OAKWOOD SUITES', hex: 0xf2efe6, crown: false },
    totem: { text: 'OAKWOOD\nSUITES', hex: 0xf2efe6 }, flags: 2 },
];
