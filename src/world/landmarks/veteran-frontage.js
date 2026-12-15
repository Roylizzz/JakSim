import * as THREE from 'three';
import { offR, safeInset, safeRoofBox, PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { getRoadCorridorIntel, samplePolylineAt } from '../road-corridor-intel.js';
import { SIDEWALK_STRIP_M } from '../buildings/civic-taxonomy.js';
import { put3DText } from './text-3d.js';
import { wingRoof } from './wing-roof.js';

// Public street elevations only. Sources and limits: docs/research/veteran-frontage.md.
// These strips sit BEHIND the existing public walk; never tile over it or a side street.
export function veteranBeds(ring, roads, blocked) {
  const road = roads?.getRoad('w18078237');
  if (!road || road.pts.length < 2 || road.underpass || road.y) return [];
  const [x0, z0] = road.pts[0], [x1, z1] = road.pts.at(-1);
  const len = Math.hypot(x1 - x0, z1 - z0);
  if (len < 1) return [];
  const tx = (x1 - x0) / len, tz = (z1 - z0) / len;
  const s = ring.map(([x, z]) => (x - x0) * tx + (z - z0) * tz);
  const start = Math.max(2, Math.min(...s)), end = Math.min(len - 2, Math.max(...s));
  const setback = road.hw + SIDEWALK_STRIP_M + 1.52;
  // Work on the civic fronts, not the opposite side, regardless of way direction.
  const side = Math.sign((ring[0][0] - x0) * tz - (ring[0][1] - z0) * tx);
  const count = Math.floor((end - start) / 7.4);
  const beds = [];
  for (let i = 0; i < count; i++) {
    const d = start + (i + 0.5) * (end - start) / count;
    // Survey stations are referenced to the street chord, but offsets follow
    // the local tangent, including the denser canonical road polyline.
    const p = samplePolylineAt(road.pts, road.cumLen, d * road.totalLen / len);
    const x = p.x + side * setback * p.tz, z = p.z - side * setback * p.tx;
    const half = 3.14, depth = 1.04;
    if (roads.findGroundRoadAtFootprint(x, z, p.tx, p.tz, half, depth, 0.48, true)) continue;
    if (blocked && [-half, 0, half].some(t => blocked(x + p.tx * t, z + p.tz * t, depth + 1.1))) continue;
    beds.push({ x, z, tx: p.tx, tz: p.tz, side, half, depth, i });
  }
  return beds;
}

export function veteranFrontage(ctx, host, m, type) {
  const { fid, r } = host, { LMK, LK } = ctx;
  const { ext, edges, frame, box, cyl, hollowParapet } = LK;
  const rings = ctx.orient(r.r.map(ctx.pts2)), ring = rings[0];
  const tower = type === 'tower', hall = type === 'krida', court = type === 'court';
  const put = (mat, geo) => LMK.put(mat, geo, fid);
  const part = (mat, f, ...args) => put(mat, box(f, ...args));
  const slab = (mat, loops, y0, y1) => put(mat, ext(loops, y0, y1));
  const roads = getRoadCorridorIntel(ctx);
  const shrubs = [];
  const trees = ctx.state?.EXTRA_TREES;
  const grow = (x, z, species, scale) => {
    if (!trees || ctx.inBld?.(x, z, 2.9) || trees.some(t => t && Math.hypot(x-t[0], z-t[1]) < 4.2)) return;
    trees.push([x, z, species, scale, 0.54, 2, 0.1]);
  };
  const clipped = (f, u, v, w, d) => {
    const [x, z] = f.P(u, v);
    return !roads || roads.findGroundRoadAtFootprint(x, z, ...f.u, w / 2, d / 2, 0.35, true);
  };
  // Keep the mapped court open in the base, glazing, floor slabs and roof.
  const wall = hall ? m.grey : tower ? m.white : m.cream;
  const glass = tower ? m.blue : m.glass;
  const h = r.h, top = court ? h : h - (tower ? 2.2 : 0.74);
  const floors = tower ? 12 : hall ? 7 : court ? 4 : 2;
  const lobby = hall ? 5.1 : tower ? 4.25 : top / floors;
  const pitch = (top - lobby) / (floors - 1);
  const panes = rings.map((loop, k) => k ? offR(loop, 0.5) : safeInset(loop, 0.5) || loop);
  slab(m.stone, rings, PLINTH_EMBED_Y, 0.62);
  slab(glass, panes, 0.6, top - 0.28);
  for (let level = 1; level < floors; level++) {
    const y = lobby + (level - 1) * pitch;
    slab(wall, rings, y - 0.44, y + (court ? 0.63 : 0.35));
  }
  const faces = edges(ring, 2);
  const front = hall ? faces.reduce((a, b) => a.n[1] < b.n[1] ? a : b) : null;
  for (const e of [...faces, ...rings.slice(1).flatMap(loop => edges(loop, 2))]) {
    const bays = Math.max(1, Math.round(e.l / (tower ? 3.25 : 3.8)));
    const step = e.l / bays;
    for (let i = 0; i < bays; i++) {
      const u = step * i;
      const wide = tower && (i === 1 || i === bays - 1);
      const bottom = e === front && Math.abs(u - e.l / 2) < 6.9 ? lobby : 0.58;
      part(wall, e.fr, u, 0.26, bottom, wide ? 0.94 : 0.46, top - bottom - 0.14, 0.68);
      if (!court) {
        part(m.alu, e.fr, u + step / 2, 0.44, 0.61, 0.095, top - 0.81, 0.19);
      }
    }
    if (tower) {
      for (const y of [lobby, lobby + pitch * 5, top - 0.48]) {
        part(m.cream, e.fr, e.l / 2, -0.12, y - 0.27, e.l + 0.52, 0.24, 0.54);
      }
    }
  }
  slab(wall, rings, top - 0.42, top);
  if (court) {
    put(m.tile, wingRoof(rings, top, 3.4));
  } else {
    slab(m.roof, [ring], top - 0.04, top + 0.08);
    put(wall, hollowParapet(ring, top - 0.2, top + 0.69, 0.071, 0.46));
    if (tower) {
      const seat = safeRoofBox(ring, { margin: 2, maxW: 8.4, maxD: 11.6 });
      if (seat) {
        const f = frame(seat.cx, seat.cz, seat.ang);
        part(m.grey, f, 0, 0, top + 0.06, seat.pw, 1.91, seat.pd);
        part(m.cream, f, 0, 0, top + 1.95, seat.pw + 0.3, 0.25, seat.pd + 0.3);
      }
    }
  }
  if (ctx.FT?.[fid]) ctx.FT[fid].top = court ? top + 3.52 : h;

  // Krida Bhakti's three lines of relief lettering sit on a dark grey lintel,
  // not on the skyline. The side road is NOT the addressed elevation.
  if (front && front.l > 19) {
    const f = front.fr, centre = front.l / 2;
    if (!clipped(f, centre, -1.88, 18.8, 3.76)) {
      const [x, z] = f.P(centre, -1.88);
      registerParcelExclusion(ctx, x, z, 9.4, 1.88, f.a, 'krida-porch');
      slab(m.stone, [LK.rect(f, centre - 6.95, centre + 6.95, -1.99, 0.52)], PLINTH_EMBED_Y, 0.66);
      const lip = (u, v, y) => f.P3(centre + u, v, y);
      put(m.roof, LK.tris(LK.quad(lip(-4.85, -1.99, 0.66), lip(4.85, -1.99, 0.66),
        lip(4.85, -3.74, 0.24), lip(-4.85, -3.74, 0.24))));
      for (const side of [-1, 1]) {
        part(m.walk, f, centre + side * 5.82, -2.86, PLINTH_EMBED_Y, 1.93, 0.82, 1.74);
      }
      for (const side of [-1, 1]) {
        const u = centre + side * 6.56;
        part(m.grey, f, u, -0.79, PLINTH_EMBED_Y, 0.86, 5.35, 2.38);
        for (let i = 0; i < 4; i++) {
          part(m.alu, f, u - side * 0.43, -1.85 + 0.19 * i, 0.62, 0.13, 3.05, 0.095);
        }
        const [lx, lz] = f.P(u, -3.04);
        put(m.alu, cyl(lx, lz, PLINTH_EMBED_Y, 2.66, 0.085, 0.066, 8));
        put(m.white, new THREE.SphereGeometry(0.274, 10, 6).translate(lx, 2.7, lz));
        const [px, pz] = f.P(centre + side * 8.28, -3.48);
        grow(px, pz, 3, 0.86);
        for (let i = 0; i < 6; i++) {
          const [sx, sz] = f.P(centre + side * (5.08 + i * 0.29), -2.49);
          shrubs.push([sx, 0.68, sz, f.a, 0.53, 0.83, 0.65, 0.21, 0.39, 0.14, 'shrub']);
        }
      }
      part(m.grey, f, centre, -0.84, 3.62, 13.1, 1.52, 2.20);
      part(m.roof, f, centre, -0.82, 5.13, 12.05, 0.1, 2.12);
      part(m.alu, f, centre, -1.95, 5.02, 12.14, 0.085, 0.13);
      for (const [text, du, y, size] of [['GEDUNG', -1.92, 4.69, 0.23], ['KRIDA BHAKTI', 0, 4.16, 0.44], ['SEKRETARIAT NEGARA', 0, 3.81, 0.236]]) {
        const [sx, sz] = f.P(centre - du, -1.95);
        put3DText(LMK, m.white, text, sx, y, sz, ...front.n, size, 0.093, fid, 0.19, 0.029);
      }
    }
  }
  if (!court) {
    for (const { x, z, tx, tz, side, half, i } of veteranBeds(ring, roads, ctx.inBld)) {
      const f = frame(x, z, Math.atan2(tz, tx));
      const w = half * 2;
      // A narrow drainage band and planted pockets instead of painting the whole setback.
      part(m.walk, f, 0, 0.71 * side, PLINTH_EMBED_Y, w, 0.54, 0.61);
      part(m.roof, f, 0, 0.71 * side, 0.38, w - 0.25, 0.043, 0.24);
      for (let k = -2; k <= 2; k++) part(m.grey, f, k * 1.15, 0.71 * side, 0.42, 0.11, 0.036, 0.29);
      part(m.stone, f, 0, -0.26 * side, PLINTH_EMBED_Y, w - 0.06, 0.58, 1.27);
      part(m.soil, f, 0, -0.26 * side, 0.4, w - 0.28, 0.065, 1.06);
      // Alternate small canopies with low beds.
      const tree = i % 2 === 0;
      if (tree) grow(x + 0.26 * side * tz, z - 0.26 * side * tx, hall ? 3 : 2, 0.77);
      for (let j = -4; j <= 4; j++) {
        if (tree && !j) continue;
        const [sx, sz] = f.P(j * 0.635, -side * 0.26);
        shrubs.push([sx, 0.462, sz, f.a, 0.69, 0.62 + 0.06 * (j % 3), 0.78, 0.14, 0.37, 0.12, j % 3 ? 'shrub' : 'shrubPucuk']);
      }
    }
  }
  if (shrubs.length) ctx.streetStreamer?.enqueueShrubs?.('veteran-edge-' + r.id, shrubs);
}
