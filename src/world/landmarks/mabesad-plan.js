import { veteranWalkGuard } from './veteran-i-plan.js';
import { clearance, inPoly } from './grogol-campus-plan.js';
import { planMallStreets } from './satrio-malls-plan.js';

/* Mabes TNI AD block and the Jl. Veteran I shop row. Pure data and planting plan.
   VERIFIED from published photographs and street-level views: oval running track with striped turf on a dark apron, long white banded office slab, white buildings under dark hip roofs, the pillar and spear fence, shop fronts on Jl. Veteran I.
   Aerial imagery of the compound itself is blurred at source, so interior furniture, the glass towers' exact positions and all storey heights are INFERRED. */
export const MABESAD_CURATION = {
  w292266501: { n: 'Markas Besar TNI Angkatan Darat (Mabesad) · Sayap Depan', h: 13, st: 3, t: 'government_office', own: true, note: 'Markas Besar TNI AD (Jl. Veteran No. 5 / Jl. Medan Merdeka Utara): bangunan bergaya kolonial-klasik batu pasir hangat ber-lengkung masuk agung & atap limasan gelap.' },
  w28756545: { n: 'Markas Besar TNI Angkatan Darat (Mabesad) · Gedung Utama', h: 15.0, st: 3, t: 'government_office', own: true, note: 'Gedung Utama Markas Besar TNI AD ber-selasar kolonade krem-batu pasir & atap limasan gelap.' },
  w493611539: { n: 'Markas Besar TNI AD · Gedung Utama', h: 30, st: 3, t: 'government_office', own: true, note: 'Blok kantor panjang berpita putih di sisi lapangan Mabes TNI AD.' },
  // Unnamed rear wings. Keep each atlas shell/picker; no unsupported business labels.
  w493611540: { n: '', h: 7, st: 2, t: 'yes', own: true },
  w493611542: { n: '', h: 7, st: 2, t: 'yes', own: true },
  w493611543: { n: '', h: 3.5, st: 2, t: 'yes', own: true },
  w493611545: { n: '', h: 3.5, st: 2, t: 'yes', own: true },
  w493611546: { n: '', h: 7, st: 2, t: 'yes', own: true },
  w493611547: { n: '', h: 7, st: 2, t: 'yes', own: true },
  w493611551: { n: '', h: 7, st: 2, t: 'yes', own: true },
  w493611552: { n: '', h: 7, st: 2, t: 'yes', own: true },
  w493611553: { n: '', h: 3.5, st: 2, t: 'yes', own: true },
  w493611555: { n: '', h: 7, st: 2, t: 'yes', own: true },
  w493611556: { n: '', h: 7, st: 2, t: 'yes', own: true },
  w493611557: { n: '', h: 7, st: 2, t: 'yes', own: true },
  w493611558: { n: '', h: 7, st: 2, t: 'yes', own: true },
  w493611563: { n: '', h: 7, st: 2, t: 'yes', own: true },
  w493611559: { n: '21 Factory · Pondok Wong Palembang · Jl. Veteran I', h: 9, st: 3, t: 'commercial', own: true, note: 'Deret ruko dan rumah makan Jl. Veteran I.' },
  w493611561: { n: 'Hotel Sriwijaya', h: 12, st: 3, t: 'hotel', own: true, note: 'Hotel Sriwijaya, Jl. Veteran; batas bangunan belum terverifikasi.' },
  w153748551: { n: 'Kantor Sekretariat Pengendalian Operasional Pembangunan', h: 36, st: 3, t: 'government_office', own: true, note: 'Gedung kantor pemerintah 8 lantai koridor Veteran–Bina Graha ber-pita jendela tersembunyi & parapet rongga.' },
  w493611549: { n: 'Kopi Konnichiwa · Jl. Veteran I', h: 9, st: 2, t: 'commercial', own: true, note: 'Ruko Jl. Veteran I.' },
  w493611550: { n: 'Deret Ruko Jl. Veteran I', h: 9, st: 2, t: 'commercial', own: true, note: 'Deret ruko Jl. Veteran I.' },
  w493611560: { n: 'Bangunan Jl. Veteran I No. 3', h: 5, st: 2, t: 'commercial', own: true, note: 'Bangunan rendah beratap genteng dengan tembok bermural, Jl. Veteran I No. 3.' },
  w493611562: { n: 'Hotel Sriwijaya · Sayap Timur', h: 9, st: 2, t: 'hotel', own: true, note: 'Sayap Hotel Sriwijaya, Jl. Veteran; batas bangunan belum terverifikasi.' },
  w493611564: { n: 'Hotel Sriwijaya · Sayap Selatan', h: 10, st: 2, t: 'hotel', own: true, note: 'Sayap Hotel Sriwijaya, Jl. Veteran; batas bangunan belum terverifikasi.' },
  w492891278: { n: 'Rumah Makan Ambo Jowo · Jl. Veteran I', h: 8, st: 2, t: 'restaurant', own: true, note: 'Rumah makan di ujung selatan deret Jl. Veteran I.' },
  w157489869: { n: 'Paviliun Dinas Veteran', h: 8, st: 2, t: 'government_office', own: true, note: 'Paviliun kantor; nama belum terverifikasi.' },
  w1582448702: { n: 'Paviliun Dinas Kemendagri', h: 7, st: 2, t: 'government_office', own: true, note: 'Paviliun kantor; nama belum terverifikasi.' },
};
export const ZONE = { x: [60, 240], z: [-1735, -1372] };
export const FENCE = {
  south: [[112, -1384.2], [135, -1384.6], [160, -1384.2], [176, -1386.5], [190, -1392.5], [203, -1402], [211, -1412]],
  north: [[112, -1717.6], [150, -1709.8], [240, -1691.2]],
};
export const COURT = [[123, -1404], [196, -1400], [197, -1405.5], [126, -1413]];
export const PARADE = [[164, -1484], [178, -1484], [183, -1520], [193, -1604], [193, -1622], [180, -1624], [176, -1600], [166, -1520]];
export const NORTH_LOT = [[140, -1630], [188, -1630], [188, -1646], [180, -1650], [140, -1646]];
export const CANOPIES = [[-40, 0], [-24, 1], [-8, 2], [8, 3], [24, 4]];

const r2 = v => +v.toFixed(2);
export const grow = (W, k) => { const x = W.reduce((s, p) => s + p[0], 0) / W.length, z = W.reduce((s, p) => s + p[1], 0) / W.length; return W.map(p => { const l = Math.hypot(p[0] - x, p[1] - z) || 1; return [p[0] + (p[0] - x) * k / l, p[1] + (p[1] - z) * k / l]; }); };
/* Points every `step` metres along a line, each marked open where a driveway or a building is in the way */
export function fenceRun(line, K, step = 4) {
  const out = []; let left = 0;
  for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let t = left; for (; t < L; t += step) { const x = a[0] + (b[0] - a[0]) * t / L, z = a[1] + (b[1] - a[1]) * t / L; out.push({ x: r2(x), z: r2(z), a: Math.atan2(b[1] - a[1], b[0] - a[0]), ok: K.road(x, z) > 1.6 && K.bld(x, z) > 1 }); } left = t - L; }
  return out;
}
export { band } from './veteran-i-plan.js';
export function planMabesad(roads, blds, lots, oval) {
  const K = clearance(roads, blds, ZONE), stop = [grow(oval, 12), COURT, PARADE, NORTH_LOT], streets = planMallStreets(roads, blds, [...lots, ...stop], [ZONE]);
  const fences = Object.values(FENCE).map(l => fenceRun(l, K)), onFence = (x, z, d) => fences.some(f => f.some(p => Math.hypot(p.x - x, p.z - z) < d)), free = (x, z, d = 2.4) => !onFence(x, z, d) && !stop.some(W => inPoly(W, x, z));
  const onVeteranWalk = veteranWalkGuard(roads,true);
  for (const k of Object.keys(streets)) streets[k] = streets[k].filter(([x, z]) => !onVeteranWalk(x, z) && !onFence(x, z, 3));
  const trees = [], beds = [], lamps = [];
  fences.forEach((f, k) => f.forEach((p, i) => { const s = k ? 1 : -1, nx = -Math.sin(p.a) * s, nz = Math.cos(p.a) * s, x = p.x + nx * 3.4, z = p.z + nz * 3.4; if (!p.ok || K.road(x, z) < 2.4 || K.bld(x, z) < 2.6) return; if (i % 3 === 1) { if (K.bld(x, z) > 5) trees.push([r2(x), r2(z), i % 2 ? 'tabebuya' : 'palem', 0.8]); } else beds.push([r2(x), r2(z), p.a, i]); }));
  /* shade round the running track apron */
  const ring = grow(oval, 14); ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); for (let t = 4; t < L; t += 11) { const x = p[0] + (q[0] - p[0]) * t / L, z = p[1] + (q[1] - p[1]) * t / L; if (!free(x, z) || K.road(x, z) < 1.8 || K.bld(x, z) < 4.2) continue; (Math.round(t) % 2 ? lamps : trees).push(Math.round(t) % 2 ? [r2(x), r2(z), 0] : [r2(x), r2(z), 'ketapang_tier', 0.78]); } });
  return { K, streets, fences, trees, beds, lamps };
}
