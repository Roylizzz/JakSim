import { SUGBK_PLAN } from './sugbk-plan.js';
import { put3DText } from './text-3d.js';
import { mkOfficialLogoMat, mountLogoOnFrame } from './official-logos.js';

// PPKGBK DiscoverGBK/40, /29, /23, respectively. The operator pins are
// INSIDE the bowl polygon, not freestanding kiosks on the runners' route.
// Keep their bearing, snapping each to the nearest inter-column opening.
// See docs/research/gbk-runner-parcels.md for evidence and limitations.
const SHOPS = [
  ['corner', 106.80166803227917, -6.218181501341386, -2861.24, 3821.66],
  ['point',  106.80176471022412, -6.218922063691645, -2850.54, 3903.55],
  ['bakso',  106.80202691739517, -6.219669448555022, -2821.52, 3986.19],
];

export function concourseBays(f, toXZ) {
  const { outer: [ru, rv], facade: { cols } } = SUGBK_PLAN;
  const step = Math.PI * 2 / cols;
  return SHOPS.map(([key, lon, lat, x0, z0]) => {
    const [x, z] = toXZ ? toXZ(lon, lat) : [x0, z0];
    const [cx, cz] = f.P(0, 0);
    const project = axis => (x - cx) * axis[0] + (z - cz) * axis[1];
    const k = Math.round(Math.atan2(project(f.v) / rv, project(f.u) / ru) / step);
    const c = Math.cos(k * step), s = Math.sin(k * step);
    const pos = f.P(ru * c, rv * s);
    // u tangent, +v outward. Same normal as the stadium's column builder.
    const a = f.a + Math.atan2(ru * s, rv * c) - Math.PI / 2;
    const width = 2 * Math.sin(step / 2) * Math.hypot(ru * s, rv * c) - 1.85;
    return { key, pos, k, a, width };
  });
}

export function addConcourseShops(ctx, f, fid, m) {
  const { LMK, LK, box } = ctx;
  const y = SUGBK_PLAN.y.plinthTop;
  const ceiling = SUGBK_PLAN.facade.levels[0] - SUGBK_PLAN.facade.slabT;
  for (const { key, pos, a, width } of concourseBays(f, ctx.toXZ)) {
    const fr = LK.frame(...pos, a);
    const put = (mat, u, v, base, w, h, d) => LMK.put(mat, box(fr, u, v, base, w, h, d), fid);
    const letters = (text, mat, u, v, base, h) => {
      const [x, z] = fr.P(u, v);
      put3DText(LMK, mat, text, x, base, z, fr.v[0], fr.v[1], h, 0.062, fid, 0.09, 0.022);
    };
    // The entire shop lives between two piers under the existing first slab.
    // No separate roof or floor, no geometry on Jl Lingkar Stadion.
    const hw = width / 2;
    for (const side of [-1, 1]) {
      put(m.white, side * (hw - 0.10), -4.3, y, 0.2, ceiling - y, 5.6);
      put(m.glass, side * (hw + 0.8) / 2, -2, y, hw - 1.2, 2.78, 0.15);
      put(m.steel, side * 1.03, -1.96, y, 0.11, 2.83, 0.20);
      put(m.glass, side * 0.49, -2.24, y, 0.95, 2.78, 0.12);
      put(m.steel, side * 0.12, -2.14, y + 0.85, 0.052, 0.65, 0.11);
      put(m.steel, side * 1.01, -2.12, y, 0.11, 2.82, 0.31);
      put(m.warm, side * (hw * 0.55), -0.72, y + 2.61, 1.12, 0.07, 0.14);
    }
    // The previous recessed sign was hidden behind the first concourse slab
    // from the game camera. Return the soffit to the pier line, not past it.
    put(m.white, 0, -1.09, y + 2.68, width - 0.4, ceiling - y - 2.68, 2.39);
    const table = (u, v, mat, seat) => {
      put(mat, u, v, y + 0.70, 1.30, 0.08, 0.70);
      for (const side of [-1, 1]) {
        put(seat, u + side * 0.5, v, y, 0.072, 0.70, 0.60);
        put(seat, u, v + side * 0.62, y + 0.4, 1.17, 0.085, 0.32);
        for (const leg of [-0.42, 0.42]) put(seat, u + leg, v + side * 0.62, y, 0.075, 0.4, 0.25);
      }
    };
    if (key === 'corner') {
      // GBK Corner: double-line red letters, individual timber vendor carts,
      // communal seats and a clear central approach.
      letters('GBK', m.red, 0, 0.116, 3.56, 0.4);
      letters('CORNER', m.red, 0, 0.116, 3.24, 0.25);
      for (const side of [-1, 1]) {
        const u = side * 2.42;
        put(m.wood, u, -1.23, y, 1.95, 0.9, 0.68);
        put(m.tan, u, -1.20, y + 0.90, 2.09, 0.08, 0.79);
        for (const offset of [-0.90, 0.90]) put(m.wood, u + offset, -1.42, y + 0.98, 0.07, 1.06, 0.07);
        put(m.wood, u, -1.42, y + 2.03, 1.92, 0.42, 0.10);
        put(m.white, u, -1.35, y + 2.075, 1.80, 0.33, 0.06);
        for (const v of [0.45, 2.52]) table(u, v, m.tan, m.wood);
      }
    } else if (key === 'bakso') {
      put(m.yellow, 0, 0.17, 3.07, 3.9, 0.91, 0.14);
      letters('BAKSO', m.red, 0, 0.25, 3.45, 0.42);
      letters('LAPANGAN TEMBAK SENAYAN', m.steel, 0, 0.25, 3.18, 0.145);
      for (const side of [-1, 1]) {
        table(side * 2.08, -0.05, m.tan, m.white);
        table(side * 2.08, 2.02, m.tan, m.white);
        const u = side * (hw - 0.55);
        for (const v of [-1.12, 0.07]) {
          put(m.white, u, v, y, 0.08, 0.61, 0.42);
          put(m.clay, u, v, y + 0.61, 0.46, 0.27, 0.88);
          const [x, z] = fr.P(u, v);
          m.shrubs?.push([x, y + 0.88, z, a, 0.35, 0.32, 0.45, 0.23, 0.46, 0.12]);
        }
      }
    } else {
      for (const [i, mat] of [m.yellow, m.blue, m.red].entries()) {
        put(mat, 0, 0.17, 3.13 + i * 0.28, width - 0.44, 0.28, 0.14);
      }
      const logo = mkOfficialLogoMat(ctx, 'indomaret', { mode: 'cutout', wPx: 384, hPx: 192, nightGain: 1.25 });
      mountLogoOnFrame(ctx, fr, 1.76, 0.36, 3.63, 1.46, 0.57, 0, logo, { mat: m.white, depth: 0.095, fid });
      put(m.white, 2, 0.33, 3.02, 1.14, 0.26, 0.18);
      letters('POINT', m.blue, 2, 0.43, 3.06, 0.19);
      put(m.blue, 0, -1.88, 1.79, width - 0.46, 0.10, 0.12);
      table(-2.55, 0.12, m.white, m.steel);
      // Outside promo stand and two cylindrical bins from PPKGBK's shop photo.
      put(m.steel, 2.84, -0.24, y, 0.75, 1.29, 0.25);
      put(m.red, 2.84, -0.08, y + 0.18, 0.69, 1.05, 0.10);
      for (const u of [3.76, -3.76]) LMK.put(m.steel, ctx.cyl(...fr.P(u, 1.24), y, 0.83, 0.21, 0.21, 10), fid);
    }
  }
}
