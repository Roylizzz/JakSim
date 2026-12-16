import { veteranWalkGuard } from './veteran-i-plan.js';
import { clearance, inPoly } from './grogol-campus-plan.js';
import { spot } from './rasuna-epicentrum-plan.js';
import { planMallStreets } from './satrio-malls-plan.js';

/* Lapangan Banteng, its ring of buildings and the Istiqlal pond garden: pure data and planting plan.
   VERIFIED from the map: the half-moon pool, the curved gallery, pitches, courts and paths. The terrace outline and the hotel garden were read off satellite view.
   INFERRED: tier heights, jets, kiosks and all planting positions. */
export const BANTENG_CURATION = {
  w1178759822: { n: 'Tribun Stadion Banteng', h: 7, st: 2, t: 'grandstand', own: true, note: 'Tribun beratap di sisi selatan lapangan sepak bola Lapangan Banteng.' },
  w155242951: { n: 'Gedung perkantoran Lapangan Banteng Timur', h: 18, st: 2, t: 'government_office', own: true, note: 'Blok kantor kompleks Lapangan Banteng Timur; nama belum terverifikasi.' },
  w28705693: { n: 'Gedung perkantoran Lapangan Banteng Timur', h: 16, st: 2, t: 'government_office', own: true, note: 'Blok kantor kompleks Lapangan Banteng Timur; nama belum terverifikasi.' },
  w501941669: { n: 'Gedung perkantoran Pasar Baru Timur', h: 14, st: 2, t: 'government_office', own: true, note: 'Blok kantor; nama belum terverifikasi.' },
  w1162337667: { n: 'Gedung penunjang Hotel Borobudur', h: 8, st: 2, t: 'hotel', own: true, note: 'Bangunan rendah di taman Hotel Borobudur.' },
  w490040115: { n: 'Gedung penunjang Hotel Borobudur', h: 12, st: 2, t: 'hotel', own: true, note: 'Bangunan rendah di taman Hotel Borobudur.' },
};

export const ZONES = [{ x: [240, 1178], z: [-1975, -1090] }];
/* Park frame: origin on the pool's straight edge, +u east-north-east along it, +v towards the amphitheatre */
export const AXIS = { x: 828, z: -1453, yaw: Math.atan2(-0.442, 0.897) };
export const at = (u, v) => [AXIS.x + u * Math.cos(AXIS.yaw) - v * Math.sin(AXIS.yaw), AXIS.z + u * Math.sin(AXIS.yaw) + v * Math.cos(AXIS.yaw)];
export const ARC = { v: -12.8, pool: 54.5, tier0: 59.5, deck: 67, out: 70, from: 28, to: 152, ramp: 17 };
const rad = Math.PI / 180;
export const arcAt = (deg, r) => at(Math.cos(deg * rad) * r, ARC.v + Math.sin(deg * rad) * r);
export const sector = (r0, r1, a0, a1) => { const n = Math.max(2, Math.ceil((a1 - a0) / 3)), p = []; for (let i = 0; i <= n; i++) p.push(arcAt(a0 + (a1 - a0) * i / n, r1)); for (let i = n; i >= 0; i--) p.push(arcAt(a0 + (a1 - a0) * i / n, r0)); return p; };
export const TERRACE = [at(-52, -45), at(52, -45), at(52, -0.8), at(-52, -0.8)];
export const PARK = [[657, -1411.5], [676, -1370.5], [704.5, -1309], [728, -1278], [749.5, -1270.5], [765, -1271.5], [971.5, -1372], [1000, -1390], [1012.5, -1405], [1021, -1425], [1022.5, -1441], [923.5, -1681], [901.5, -1683.5], [807, -1634.5], [629.5, -1546], [611, -1521.5], [612.5, -1506.5]];
export const STADIUM = { x: 853, z: -1592.5, yaw: Math.atan2(-0.449, 0.893), straight: 82, r: 33, lane: 6, l: 96, w: 56 };
export const oval = (r, n = 18) => { const c = Math.cos(STADIUM.yaw), s = Math.sin(STADIUM.yaw), p = []; for (const side of [1, -1]) for (let i = 0; i <= n; i++) { const t = -Math.PI / 2 + Math.PI * i / n, u = side * (STADIUM.straight / 2 + Math.cos(t) * r), v = side * Math.sin(t) * r; p.push([STADIUM.x + u * c - v * s, STADIUM.z + u * s + v * c]); } return p; };
export const FOOTBALL_W = [[736, -1463], [801, -1497], [752, -1583], [689, -1557]];
export const COURTS = ['w1178759828', 'w1178759825', 'w1178759824', 'w1178759827'];
export const POND = [[306, -1321.5], [288.5, -1303], [284.5, -1274], [293.5, -1257], [315, -1248], [389.5, -1280], [394.5, -1316], [383, -1328], [347, -1348], [325, -1332.5]];
export const GARDEN = [[258, -1245], [278, -1220], [306, -1220], [362, -1248.5], [393.5, -1264.5], [402, -1281], [401.5, -1316], [386.5, -1331.5], [347.5, -1351], [312.5, -1366], [279, -1374.5], [262, -1342], [256.5, -1288]];
export const HOTEL = { x: 900, z: -1262, yaw: Math.atan2(-0.442, 0.897), pool: { x: 900, z: -1150, l: 44, w: 19 }, lawn: [[880, -1228], [968, -1246], [975, -1188], [880, -1186]] };
/* shrub and flower market strip on the park's south-east lawn */
export const FLONA = [[846, -1352], [862, -1330], [912, -1358], [898, -1382]];

/* Courts, the club house between them and the half-moon terrace stay clear of crowns, not just trunks: [x0, x1, z0, z1] */
const CLEAR = [[651.5, 687.5, -1473.5, -1432], [661.5, 726.5, -1528.5, -1473.5], [645.5, 711.5, -1559, -1502.5], [625.5, 659.5, -1523.5, -1484.5], [647.5, 662.5, -1485.5, -1471]];
export const BANTENG_NO_TREE_RECTS = CLEAR.map(([a, b, c, d], i) => { const m = i === 4 ? 7 : 3; return [a - m, b + m, c - m, d + m]; });
const r2 = v => +v.toFixed(2), h2 = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
const grown = (W, k) => { const x = W.reduce((s, p) => s + p[0], 0) / W.length, z = W.reduce((s, p) => s + p[1], 0) / W.length; return W.map(p => { const l = Math.hypot(p[0] - x, p[1] - z) || 1; return [p[0] + (p[0] - x) * k / l, p[1] + (p[1] - z) * k / l]; }); };
export const MOON = [...Array(25)].map((_, i) => arcAt(6 + i * 7, ARC.out + 2));
export const HOTEL_POOL = (() => { const { x, z, l, w } = HOTEL.pool; return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * (w / 2 + 5), z + b * (l / 2 + 5)]); })();
export const blocked = courts => [TERRACE, MOON, oval(STADIUM.r + STADIUM.lane + 1.5), FOOTBALL_W, ...courts.map(c => grown(c, 6)), grown(POND, 3), FLONA, HOTEL_POOL];

export function planBanteng(roads, blds, lots = [], courts = []) {
  const stop = blocked(courts), K = clearance(roads, blds, ZONES[0]), hit = (x, z) => stop.some(W => inPoly(W, x, z)), inLot = lots.map(W => ({ W, x0: Math.min(...W.map(p => p[0])), x1: Math.max(...W.map(p => p[0])), z0: Math.min(...W.map(p => p[1])), z1: Math.max(...W.map(p => p[1])) })).filter(l => l.x1 > 240 && l.z0 < -1090);
  const inClear = (x, z) => BANTENG_NO_TREE_RECTS.some(q => x > q[0] && x < q[1] && z > q[2] && z < q[3]);
  const onLot = (x, z) => inLot.some(l => x >= l.x0 && x <= l.x1 && z >= l.z0 && z <= l.z1 && inPoly(l.W, x, z));
  const streets = planMallStreets(roads, blds, [...lots, ...stop], ZONES);
  const onVeteranWalk = veteranWalkGuard(roads,true);
  for (const k of Object.keys(streets)) streets[k] = streets[k].filter(([x, z]) => !onVeteranWalk(x, z) && !inClear(x, z) && !inPoly(PARK, x, z) && !inPoly(GARDEN, x, z));
  const taken = stop.slice(), lamps = [], benches = [], beds = [], trees = [], shrubs = [];
  /* park walks: lamps and benches beside the mapped footpaths, flower beds between them */
  const inGreen = (x, z) => inPoly(PARK, x, z) || inPoly(GARDEN, x, z);
  for (const r of roads) {
    if (!/footway|path|pedestrian/.test(r.c || '')) continue;
    for (let i = 1, left = 5, n = 0; i < r.l.length; i++) {
      const [p, q] = [r.l[i - 1], r.l[i]], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (!L) continue;
      const tx = (q[0] - p[0]) / L, tz = (q[1] - p[1]) / L; let t = left;
      for (; t < L; t += 8, n++) {
        const s = n & 1 ? 1 : -1, x = p[0] + tx * t - tz * s * 2.5, z = p[1] + tz * t + tx * s * 2.5;
        if (!inGreen(x, z) || hit(x, z) || onLot(x, z) || K.road(x, z) < 1.1 || K.bld(x, z) < 2 || taken.some(w => !Array.isArray(w[0]) && Math.hypot(w[0] - x, w[1] - z) < 3.4)) continue;
        taken.push([x, z, 1.4]); (n % 4 === 0 ? lamps : n % 4 === 2 ? benches : beds).push([r2(x), r2(z), Math.atan2(tz, tx), n]);
      }
      left = t - L;
    }
  }
  /* canopy: big rain trees and angsana with a shrub layer, on a jittered grid */
  const around = oval(STADIUM.r + STADIUM.lane + 9);
  for (const [W, step] of [[PARK, 13], [GARDEN, 11]]) {
    const X = W.map(p => p[0]), Z = W.map(p => p[1]);
    for (let x = Math.min(...X); x < Math.max(...X); x += step) for (let z = Math.min(...Z); z < Math.max(...Z); z += step) {
      const h = h2(x, z), px = x + (h - 0.5) * step * 0.8, pz = z + (h2(z, x) - 0.5) * step * 0.8;
      if (!inPoly(W, px, pz) || inPoly(around, px, pz) || inClear(px, pz) || hit(px, pz) || onLot(px, pz) || K.road(px, pz) < 2.6 || K.bld(px, pz) < 8 || taken.some(w => !Array.isArray(w[0]) && Math.hypot(w[0] - px, w[1] - pz) < 3)) continue;
      if (h < 0.5) trees.push([r2(px), r2(pz), W === GARDEN ? ['palem', 'tabebuya', 'bungur', 'ketapang_tier'][Math.floor(h * 8)] : h < 0.15 ? 'trembesi' : h < 0.32 ? 'angsana' : h < 0.345 ? 'flamboyan' : h < 0.46 ? 'mahoni' : 'tabebuya_yel', r2(0.8 + h2(x + 1, z) * 0.35)]);
      else if (h < 0.78) shrubs.push([r2(px), r2(pz), 'semak_tropis', r2(0.8 + h * 0.5)]);
    }
  }
  const put = (list, road, bld, r = 20) => list.map(([x, z, ...rest]) => { const p = spot(K, taken, x, z, r, road, bld); return p && [...p, ...rest]; }).filter(Boolean);
  return {
    K, streets, lamps, benches, beds, trees, shrubs,
    kiosks: put([[762, -1332], [776, -1396], [705, -1425], [925, -1440], [960, -1448], [700, -1500], [1000, -1440], [905, -1500], [320, -1228], [290, -1358]], 1.8, 3),
    gazebos: put([[748, -1340], [972, -1436], [742, -1400], [940, -1470]], 2.4, 4.5),
    names: put([[722, -1300, 'LAPANGAN BANTENG', -0.9, 0.45], [972, -1384, 'LAPANGAN BANTENG', 0.45, 0.9], [914, -1668, 'LAPANGAN BANTENG', 0.6, -0.8], [632, -1522, 'LAPANGAN BANTENG', -0.95, -0.2], [300, -1232, 'TAMAN ISTIQLAL', -0.4, 0.9]], 2, 5, 30),
    haltes: put([[700, -1340, 2.0], [1012, -1500, 1.15], [858, -1322, 0.46]], 1.6, 2.8),
  };
}
