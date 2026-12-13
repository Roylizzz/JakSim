import * as THREE from 'three';
import { put3DText, measure3DText } from './text-3d.js';
import { COURT, worldRect } from './pura-site-plan.js';
import { parkVehicle } from '../../sim/parked-cars.js';

/* Mako Paspampres north strip: the fenced fleet-parking lane east of Jl. Kesehatan between the twin halls
   (w484269174/175) and the temple precinct, plus the temple's black-stone street wall on Jl. Petojo Melintang.
   Evidence: Street View Apr 2025 at 22 Jl. Kesehatan (continuous black iron fence on white masonry pillars,
   hedge line, rows of parked black fleet vehicles under shade canopies and mature broadleaf trees) and at
   33 Jl. Petojo Melintang (black volcanic-stone temple wall with a green mural base band and frangipani);
   Airbus/Maxar 2026 satellite for positions. The Overture detection ov_e180411a1e that used to render as a
   13x33 m three-storey block on this parking lane is suppressed in osm-loader (BESPOKE_COMPOUND_EXCL).
   INFERRED: exact wall/fence positions under the tree canopy (+-2 m), canopy extents, no gate is modelled
   because the continuous fence is all Street View proves. */
const lerpAt = (table, t) => {
  if (t <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) if (t <= table[i][0]) {
    const [t0, v0] = table[i - 1], [t1, v1] = table[i];
    return v0 + (v1 - v0) * (t - t0) / (t1 - t0);
  }
  return table[table.length - 1][1];
};
/* Jl. Kesehatan centreline x(z): same table as paspampres-site-plan, extended north to the Petojo Melintang junction */
const kesX = z => lerpAt([[-1166.7, -1329.9], [-1137, -1323], [-1083, -1309], [-1069.5, -1306], [-1035.5, -1303], [-995, -1303], [-902.5, -1304]], z);
const fenceX = z => kesX(z) + 9;

export const FENCE_NORTH = { z0: -1162, z1: -1116 };
/* strip paving between the fence line and the twin-hall west wall, south of the temple precinct */
export const STRIP_RING = [
  [-1311.8, -1152.5], [-1296.5, -1152.5], [-1296.5, -1113], [-1306.8, -1113], [-1316.5, -1138], [-1311.8, -1138],
];
/* canopy shelters over the parking rows [minX, maxX, minZ, maxZ] */
export const CANOPIES = [
  [-1312.0, -1304.0, -1149.5, -1137.5],
  [-1312.0, -1304.0, -1129, -1116.5],
];
/* black volcanic-stone street wall of the temple precinct on Jl. Petojo Melintang:
   the wall parallels the curving carriageway (centreline south offset 4.2 m = half width + sidewalk),
   it is NOT a constant-z line; x range covers the temple frontage from the junction corner to the hall corner */
export const TEMPLE_WALL = { x0: -1322, x1: -1293.5, h: 2.15, off: 4.2 };
/* Jl. Petojo Melintang centreline east of the Kesehatan junction (OSM w1108814698, width 4) */
export const MELINTANG = [[-1329.9, -1166.7], [-1273.5, -1181.0], [-1238.8, -1188.4]];
export const melintangZ = x => lerpAt([[MELINTANG[0][0], MELINTANG[0][1]], [MELINTANG[1][0], MELINTANG[1][1]], [MELINTANG[2][0], MELINTANG[2][1]]], x);
export const wallZ = x => melintangZ(x) + TEMPLE_WALL.off;
export const NO_TREE_RECTS_NORTH = [
  [-1319, -1295, -1155, -1111],
];
export const STERILE_RECTS_NORTH = [
  [-1321, -1294, -1156, -1110],
];

export function createPaspampresNorthStrip(ctx) {
  const { LMK, archSolidPBR } = ctx;
  const { frame, box, cyl, ext } = ctx.LK;
  const solid = (color, key, roughness = 0.7, metalness = 0.05) =>
    archSolidPBR(new THREE.MeshStandardMaterial({ color, roughness, metalness }), key, { scale: 0.42, wetK: 0.22, floodK: 0.6 });
  const white = solid(0xeeeeea, 'pnWhite', 0.55), stone = solid(0x8d8a83, 'pnStone'), black = solid(0x17191d, 'pnBlack', 0.45, 0.35);
  const gold = solid(0xc99a35, 'pnGold', 0.35, 0.6), steel = solid(0x9aa0a6, 'pnSteel', 0.4, 0.5);
  const yard = solid(0x595a5c, 'pnYard', 0.93), paver = solid(0x8b857b, 'pnPaver', 0.85);
  const lava = solid(0x232224, 'pnLava', 0.88), lavaCap = solid(0x151517, 'pnLavaCap', 0.8);
  const muralGrn = solid(0x3f7d3a, 'pnMuralGreen', 0.8), leafRed = solid(0xc23a30, 'pnLeafRed', 0.7);
  const canopyRf = solid(0x3a3f45, 'pnCanopyRf', 0.72, 0.3), paint = solid(0xd9dbd4, 'pnPaint', 0.8);
  const F = frame(0, 0, 0);
  const A = (mat, fid, x0, x1, z0, z1, y0, y1) => LMK.put(mat, box(F, (x0 + x1) / 2, (z0 + z1) / 2, y0, x1 - x0, y1 - y0, z1 - z0), fid);
  const C = (mat, fid, x, z, y0, h, r0, r1 = r0, seg = 8) => LMK.put(mat, cyl(x, z, y0, h, r0, r1, seg), fid);
  const text = (mat, fid, str, x, y, z, nx, nz, charH, maxW) => {
    const w = measure3DText(str, charH, 0.14);
    put3DText(LMK, mat, str, x, y, z, nx, nz, w > maxW ? charH * maxW / w : charH, 0.1, fid, 0.14, 0.06);
  };
  const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
  const [west, east, north, south] = worldRect(COURT, 0.4);
  const tree = (x, z, sp, sc = 0.95) => {
    if (x >= west && x <= east && z >= north && z <= south) return;
    if (!ctx.roadNear?.(x, z, -1, 1.6) && !ctx.inBld?.(x, z, 1.6)) (ctx.state.EXTRA_TREES ||= []).push([x, z, sp, sc, 0, 2]);
  };
  const shrub = (x, z, sc, col = [0.2, 0.46, 0.18], y = 0.18) => {
    if (!ctx.roadNear?.(x, z, -1, 0.7) && !ctx.inBld?.(x, z, 0.6)) (window.__EXTRA_SHRUBS ||= []).push([x, y, z, hash(x, z) * 6.28, sc, sc * 0.8, sc, ...col]);
  };

  /* west perimeter fence continued northwards: identical grammar to the south section, black iron on white pillars */
  function fence(fid) {
    const { z0, z1 } = FENCE_NORTH;
    for (let z = z0; z < z1 - 0.1; z += 3.2) {
      const zNext = Math.min(z1, z + 3.2);
      const a = [fenceX(z), z], b = [fenceX(zNext), zNext];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]), fr = frame(a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0]));
      LMK.put(white, box(fr, l / 2, 0, -0.15, l, 0.85, 0.3), fid);
      LMK.put(white, box(fr, 0, 0, -0.15, 0.55, 2.85, 0.55), fid);
      LMK.put(stone, box(fr, 0, 0, 2.7, 0.7, 0.2, 0.7), fid);
      for (const y of [1.0, 2.25]) LMK.put(black, box(fr, l / 2, 0, y, l - 0.55, 0.09, 0.09), fid);
      for (let s = 0.55; s < l - 0.3; s += 0.32) {
        LMK.put(black, box(fr, s, 0, 0.7, 0.055, 1.8, 0.055), fid);
        LMK.put(gold, box(fr, s, 0, 2.5, 0.08, 0.18, 0.08), fid);
      }
    }
    /* hedge line outside the fence on the street side, shade trees inside (Street View Apr 2025) */
    for (let z = z0 + 2; z < z1; z += 1.9) shrub(fenceX(z) - 0.9, z, 0.85);
    for (let z = z0 + 5, i = 0; z < z1; z += 8.5, i++) tree(fenceX(z) + 2.6, z, ['ketapang_tier', 'glodokan', 'angsana'][i % 3], 0.92);
  }

  /* paved fleet parking lane: asphalt court, bay markings, two rows of black fleet vehicles, shade canopies */
  function parking(fid) {
    LMK.put(yard, ext([STRIP_RING], -0.14, 0.15), fid);
    /* parking bay ticks along both rows */
    for (const rz of [-1145, -1124]) {
      for (let x = -1312.6; x < -1300; x += 3.1) A(paint, fid, x, x + 0.12, rz - 2.4, rz + 2.4, 0.15, 0.165);
      A(paint, fid, -1312.9, -1299.5, rz + 2.4, rz + 2.52, 0.15, 0.165);
    }
    /* rows of black fleet mpv/suv parked nose-in (Street View: black government fleet) */
    const fleet = [0.03, 0.035, 0.045];
    for (let x = -1311.4, k = 0; x < -1300.5; x += 3.1, k++) parkVehicle(ctx, x, -1145, Math.PI / 2, 0.16, k % 3 ? 'mpvLux' : 'car', fleet);
    for (let x = -1311.0, k = 0; x < -1301; x += 3.1, k++) parkVehicle(ctx, x, -1124, -Math.PI / 2, 0.16, k % 2 ? 'mpvLux' : 'car', fleet);
    /* shade canopies: open steel post frames with a thin flat dark roof, fabric edge skirt */
    for (const [x0, x1, z0, z1] of CANOPIES) {
      for (const x of [x0 + 0.3, (x0 + x1) / 2, x1 - 0.3]) for (const z of [z0 + 0.3, z1 - 0.3]) C(steel, fid, x, z, -0.15, 2.9, 0.09);
      A(canopyRf, fid, x0, x1, z0, z1, 2.9, 3.05);
      for (const z of [z0, z1]) A(black, fid, x0, x1, z - 0.06, z + 0.06, 2.55, 2.9);
      for (const x of [x0, x1]) A(black, fid, x - 0.06, x + 0.06, z0, z1, 2.55, 2.9);
    }
    /* mature broadleaf shade trees along the hall-side edge and in the lane islands, positions read off the satellite */
    const species = ['ketapang_tier', 'glodokan', 'angsana', 'ketapang_tier'];
    const spots = [
      [-1299.3, -1150.5], [-1299.0, -1139.5], [-1299.4, -1128.5], [-1299.1, -1118.5],
      [-1303.5, -1134.5], [-1316.8, -1138.5], [-1310.5, -1151.0], [-1304.2, -1119.5],
    ];
    spots.forEach(([x, z], i) => { tree(x, z, species[i % species.length], 0.95 + hash(x, z) * 0.25); shrub(x + 1.6, z + 1.2, 0.8); });
  }

  /* temple precinct street wall on Jl. Petojo Melintang: black volcanic stone panels following the road curve,
     green mural base band with red floral rhythm on the street face, pillar nodes, frangipani inside */
  function templeWall(fid) {
    const { x0, x1, h } = TEMPLE_WALL, t = 0.36;
    let xa = x0;
    while (xa < x1 - 0.1) {
      const xb = Math.min(x1, xa + 4.5);
      const za = wallZ(xa), zb = wallZ(xb);
      // box() is centred at l/2 in this frame, so its origin must be the joint.
      const fr = frame(xa, za, Math.atan2(zb - za, xb - xa));
      const l = Math.hypot(xb - xa, zb - za);
      /* masonry panel with cap */
      LMK.put(lava, box(fr, l / 2, 0, -0.14, l + 0.02, h - 0.01, t), fid);
      LMK.put(lavaCap, box(fr, l / 2, 0, h - 0.15, l + 0.12, 0.15, t + 0.1), fid);
      /* green painted base band with red floral rhythm on the street (north) face */
      LMK.put(muralGrn, box(fr, l / 2, -t / 2 - 0.02, 0.12, l - 0.2, 0.68, 0.035), fid);
      for (let u = 0.7; u < l - 0.4; u += 1.2) {
        LMK.put(leafRed, box(fr, u, -t / 2 - 0.03, 0.34, 0.18, 0.18, 0.04), fid);
      }
      /* pillar node at each panel joint, slightly proud and taller */
      LMK.put(lava, box(fr, 0, 0, -0.14, 0.48, h + 0.42, t + 0.24), fid);
      LMK.put(lavaCap, box(fr, 0, 0, h + 0.28, 0.6, 0.14, t + 0.34), fid);
      xa = xb;
    }
    /* frangipani/flowering trees inside the wall line, as photographed */
    for (const [x, sc] of [[-1307, 0.74], [-1299.5, 0.66]]) tree(x, wallZ(x) + 2.6, 'tabebuya', sc);
    /* small offerings shrine niche near the west corner */
    const shx = x0 + 1.7, shz = wallZ(shx) + 0.7;
    A(lava, fid, shx - 0.45, shx + 0.45, shz - 0.35, shz + 0.35, -0.12, 1.5);
    A(lavaCap, fid, shx - 0.6, shx + 0.6, shz - 0.42, shz + 0.42, 1.5, 1.7);
  }

  /* guard/information board inside the fence near the temple corner (colourful sign board in Street View) */
  function signboard(fid) {
    const x = fenceX(-1138) + 1.4, z = -1138;
    for (const dx of [-1.6, 1.6]) C(black, fid, x + dx, z, -0.14, 2.6, 0.07);
    A(black, fid, x - 1.9, x + 1.9, z - 0.06, z + 0.06, 1.1, 2.5);
    A(muralGrn, fid, x - 1.7, x + 1.7, z - 0.1, z - 0.04, 1.25, 2.35);
    text(paint, fid, 'MAKO PASPAMPRES', x, 2.0, z - 0.12, 0, -1, 0.3, 3.2);
    text(paint, fid, 'GRUP B', x, 1.55, z - 0.12, 0, -1, 0.26, 2.2);
    A(lavaCap, fid, x - 2.0, x + 2.0, z - 0.12, z + 0.12, 2.5, 2.66);
  }

  return {
    build() {
      (ctx.CUSTOM_NO_TREE_RECTS ||= []).push(...NO_TREE_RECTS_NORTH);
      (ctx.CUSTOM_STERILE_RECTS ||= []).push(...STERILE_RECTS_NORTH);
      const fid = ctx.getB('w484269174')?.fid ?? -1;
      fence(fid);
      parking(fid);
      templeWall(fid);
      signboard(fid);
    },
  };
}
