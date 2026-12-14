import { parkVerge, planParkVerge } from './scbd-lot8-planting.js';
import { clearance, polyIndex } from './grogol-campus-plan.js';

/* Per-building signs belong to the verified commercial builders, not
   the landscape pass. SOL and other monument anchors remain inferred. */
export const ZONE = { x: [-2540, -1470], z: [4390, 5490] };
export const SOL_ID = 'w498714763';
export const MONUMENTS = [
  ['w227442906', 'equity-tower'], ['w498714774', 'prosperity-tower'], ['w513330872', 'revenue-tower'], ['w513330873', 'treasury-tower'], ['w498714773', 'pcp'], ['w513330871', 'langham'],
  ['w513330876', 'office8'], ['w513330875', 'residence8'], ['w513330880', 'district8'], ['w492281468', 'h-club'], ['w1560949446', 'black-owl'], ['w228320888', 'capital-residence'],
  ['w125583159', 'pacific-place'], ['w228375370', 'idx'], ['w498717449', 'elysee'], ['w122152224', 'artha-graha'], ['w113880139', 'mandiri'],
];
/* Plazas, courts, gardens and lots that already have their own furniture */
export const KEEP = [[-2332,-2270,4680,4708], [-2263,-2202,4650,4690], [-2034, -1888, 4672, 4748], [-1986, -1950, 4750, 4906], [-2166, -2002, 4958, 5106], [-2334, -2236, 4964, 5140], [-2004, -1896, 4396, 4432], [-2162, -2058, 4652, 4678], [-1852, -1748, 4652, 4678],
  [-2350, -2318, 4738, 4770], [-2330, -2276, 4846, 4898], [-1990, -1946, 5086, 5136], [-1705, -1620, 4580, 4712], [-1856, -1752, 4640, 4650], [-2506, -2414, 4800, 4872], [-1785, -1735, 4700, 4790]];
const hash = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
const kept = (x, z, m = 0) => KEEP.some(r => x > r[0] - m && x < r[1] + m && z > r[2] - m && z < r[3] + m);

export function planGarden(roads, blds, lots = [], byId = () => null, K = clearance(roads, blds, ZONE)) {
  const beds = [], trees = [], parterres = [], monuments = [], cells = new Map();
  const spaced = (x, z, d) => { const i = Math.floor(x / 10), j = Math.floor(z / 10); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const t of cells.get(`${i + a},${j + b}`) || []) if (Math.hypot(t[0] - x, t[1] - z) < d) return false; return true; };
  const mark = (x, z) => { const k = `${Math.floor(x / 10)},${Math.floor(z / 10)}`; (cells.get(k) || cells.set(k, []).get(k)).push([x, z]); };
  const inLot = polyIndex(lots);
  const free = (x, z) => x > ZONE.x[0] && x < ZONE.x[1] && z > ZONE.z[0] && z < ZONE.z[1] && !kept(x, z, 1) && !inLot(x, z);
  for (const [id, logo] of MONUMENTS) {
    const W = byId(id); if (!W) continue;
    let best = null;
    for (let i = 0; i < W.length; i++) {
      const [a, b] = [W[i], W[(i + 1) % W.length]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 6) continue;
      for (const s of [-1, 1]) for (let e = 4; e < 16; e += 1) for (const t of [0.25, 0.5, 0.75]) {
        const n = [-(b[1] - a[1]) / L * s, (b[0] - a[0]) / L * s], x = a[0] + (b[0] - a[0]) * t + n[0] * e, z = a[1] + (b[1] - a[1]) * t + n[1] * e, r = K.road(x, z), q = K.bld(x, z);
        if (!free(x, z) || r < 3.2 || r > 12 || q < 3.4 || !spaced(x, z, 9) || K.road(x + n[0], z + n[1]) > r - 0.6) continue;
        const c = e + Math.abs(r - 3.6); if (!best || c < best.c) best = { c, x, z, n };
      }
    }
    if (best) {
      // Preserve the reservation/seed order, but the signed Black Owl facade
      // owns its arrival. The garden's extra freestanding ad is not evidenced.
      if (id !== 'w1560949446') monuments.push([+best.x.toFixed(2), +best.z.toFixed(2), +best.n[0].toFixed(4), +best.n[1].toFixed(4), logo]);
      mark(best.x, best.z);
    }
  }
  for (const r of roads) {
    if (!/primary|secondary|tertiary|residential|unclassified/.test(r.c || '')) continue;
    for (const s of [-1, 1]) { let left = 7; for (let i = 1; i < r.l.length; i++) {
      const [a, b] = [r.l[i - 1], r.l[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!L) continue;
      const tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L; let t = left;
      for (; t < L; t += 15) {
        const off = s * (r.w / 2 + 5), x = a[0] + tx * t - tz * off, z = a[1] + tz * t + tx * off;
        if ([-2.2, 0, 2.2].every(q => free(x + tx * q, z + tz * q) && K.road(x + tx * q, z + tz * q) > 3.4 && K.bld(x + tx * q, z + tz * q) > 1.5) && spaced(x, z, 9)) { beds.push([+x.toFixed(2), +z.toFixed(2), Math.atan2(tz, tx), beds.length]); mark(x, z); }
      }
      left = t - L;
    } }
  }
  for (let x = ZONE.x[0]; x < ZONE.x[1]; x += 9) for (let z = ZONE.z[0]; z < ZONE.z[1]; z += 9) {
    const h = hash(x, z), px = x + (h - 0.5) * 5, pz = z + (hash(z, x) - 0.5) * 5, rd = K.road(px, pz), bd = K.bld(px, pz);
    if (!free(px, pz) || !spaced(px, pz, 6.5)) continue;
    if (rd > 5.5 && bd > 5 && h < 0.13) { parterres.push([+px.toFixed(2), +pz.toFixed(2), h * 20, parterres.length]); mark(px, pz); }
    else if (rd > 3 && bd > 3.6 && h < 0.5) { trees.push([+px.toFixed(2), +pz.toFixed(2), h < 0.2 ? 'ketapang_tier' : h < 0.28 ? 'palem' : h < 0.35 ? 'tabebuya' : h < 0.4 ? 'tabebuya_yel' : bd > 8 ? 'angsana' : 'mahoni', +(0.7 + h * 0.4).toFixed(2)]); mark(px, pz); }
  }
  // Keep existing indices stable elsewhere: the local replacement must not
  // re-seed benches, flower species or lamps across the rest of SCBD.
  // Mandiri's two landings must remain open. Filter AFTER generating
  // candidates: deleting a seed earlier would move gardens elsewhere.
  if (byId('w656621435')) {
    const clear = ([x,z]) => {
      const dx=x+2194.75, dz=z-4446.5;
      const u=.846*dx-.533*dz, v=.533*dx+.846*dz;
      return !(u>-42&&u<-19&&v>34&&v<53.5 || u>-21&&u<11&&v>-24&&v<1);
    };
    for (const group of [parterres,trees]) {
      for(let i=group.length-1;i>=0;i--)if(!clear(group[i]))group.splice(i,1);
    }
  }
  if (!byId('w228375706')) return { beds, trees, parterres, monuments };
  const elsewhere = ([x,z]) => !parkVerge(x,z);
  return {
    beds: beds.filter(elsewhere), trees: trees.filter(elsewhere),
    parterres: parterres.filter(elsewhere), monuments,
    park: planParkVerge(K,lots),
  };
}
