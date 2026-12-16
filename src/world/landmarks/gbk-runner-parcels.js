import { PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { put3DText } from './text-3d.js';

// Site pack for the runners' stops off the outer loop. Each assembly is owned
// by its host (including the apron) so cutaway and damage follow the building.
// Paths run to mapped edges, not to arbitrary nearest centreline coordinates.
export function runnerParcels(ctx, m, { putSafeTree, putShrub, putBench }) {
  const { box, LMK, ext, orient, LK: { frame } } = ctx;
  const host = (f, fid) => {
    const put = (mat, u, v, y, w, h, d) => LMK.put(mat, box(f, u, v, y, w, h, d), fid);
    const pad = (mat, u, v, w, d, top) => put(mat, u, v, PLINTH_EMBED_Y, w, top - PLINTH_EMBED_Y, d);
    const link = (u, v, x, z, width, top) => {
      const [ax, az] = f.P(u, v);
      const len = Math.hypot(x - ax, z - az);
      const p = frame((x + ax) / 2, (z + az) / 2, Math.atan2(z - az, x - ax));
      // Carry the lower tread under the landing. An angled butt joint
      // otherwise leaves a triangular hole at the outside of the turn.
      LMK.put(m.paving, box(p, -0.38, 0, PLINTH_EMBED_Y, len + 0.76, top - PLINTH_EMBED_Y, width), fid);
    };
    const bed = (u, v, w, d, y, height, tree = 0) => {
      put(m.light, u, v, y, w, height, d);
      put(m.soil, u, v, y + height - 0.08, w - 0.25, 0.12, d - 0.25);
      const n = Math.max(2, Math.floor(Math.max(w, d) / 0.85));
      for (let j = 0; j < n; j++) {
        const t = (j + 0.5) / n - 0.5;
        const [x, z] = f.P(u + (w > d ? w * t : 0), v + (w > d ? 0 : d * t));
        putShrub(x, z, 0.59 + 0.08 * (j % 3), y + height);
      }
      if (tree) putSafeTree(...f.P(u, v), tree, 0.81);
    };
    const entrance = (u, v, y, h, sign = 1) => {
      for (const side of [-1, 1]) {
        put(m.dark, u + side * 1.07, v, y, 0.13, h, 0.26);
        put(m.glass, u + side * 0.52, v, y, 0.99, h - 0.1, 0.11);
        put(m.steel, u + side * 0.13, v + sign * 0.10, y + 0.81, 0.06, 0.68, 0.105);
      }
      put(m.dark, u, v, y + h - 0.12, 2.01, 0.12, 0.26);
    };
    return { put, pad, link, bed, entrance };
  };

  // Tilt the outer fascia in one closed shell, keeping the central opening
  // plumb. The SE end shares 5.2 m of its NE edge with the locker pavilion.
  const cafe = ({ fr: f, hL, hW }, fid, name) => {
    const { put, pad, link, bed, entrance } = host(f, fid);
    const deck = 0.44, floor = 0.275;
    const left = -hL + 0.35, right = hL - 0.35, front = hW - 0.25;
    const pitch = (right - left) / 12;
    const bays = i => left + i * pitch;
    const rear = -hW + 0.6;
    pad(m.dark, 0, 0.27, 2 * hL, 2 * hW - 0.20, deck);
    // The old continuous lit bench crossed both doors; stairs were behind
    // the café, with seating below the paving. Open two actual threshold bays.
    for (let i = 0; i <= 12; i++) {
      const u = bays(i);
      const w = i === 4 || i === 8 ? 1.06 : 0.35;
      for (const v of [front, rear]) put(m.white, u, v, deck, w, 3.08, 0.40);
    }
    for (const v of [front, rear]) put(m.light, 0, v, 2.74, 2 * hL - 0.5, 0.24, 0.34);
    for (const [start, stop, v] of [[1, 10, front], [11, 12, front], [0, 3, rear], [4, 12, rear]]) {
      const u = bays((start + stop) / 2), len = (stop - start) * pitch;
      put(m.white, u, v, 0.73, len, 0.12, 0.62);
      put(m.led, u, v + Math.sign(v) * 0.20, 0.59, len - 0.28, 0.07, 0.13);
      for (let i = start; i < stop; i++) put(m.light, bays(i + 0.5), v, deck, 0.15, 0.29, 0.37);
    }
    const glassEdge = front - 3.17;
    for (const [v, doors] of [[glassEdge, [0,10]], [rear + 0.86, [3]]]) {
      for (let i = 0; i < 12; i++) {
        const u = bays(i + 0.5);
        if (doors.includes(i)) {
          entrance(u, v, deck, 2.55, Math.sign(v));
          for (const sign of [-1, 1]) put(m.dark, u + sign * (pitch / 4 + 0.54), v, deck, pitch / 2 - 1.08, 2.56, 0.16);
          put(m.dark, u, v, deck + 2.55, pitch, 0.53, 0.18);
        } else {
          put(m.glass, u, v, deck, pitch - 0.04, 3.04, 0.12);
          put(m.dark, u, v, deck, 0.07, 3.05, 0.17);
        }
        put(m.dark, bays(i), v, deck, 0.11, 3.04, 0.22);
      }
    }
    for (const side of [-1, 1]) {
      const width = glassEdge - rear - 0.86, mid = glassEdge - width / 2;
      put(m.glass, side * (hL - 0.42), mid, deck, 0.13, 3.05, width);
      for (let j = 1; j < 6; j++) {
        const v = glassEdge - j * width / 6;
        put(m.dark, side * (hL - 0.42), v, deck, 0.22, 3.04, 0.09);
        if (j % 2 === 1) put(m.light, side * (hL - 0.08), v, deck, 0.31, 3.09, 0.32);
      }
      put(m.timber, side * 12, -0.8, deck, 8, 2.96, 2.8);
      put(m.steel, side * 11.9, 1.1, deck, 8.6, 1.06, 0.72);
    }

    // OYR operator photo: square black-footed tables and timber chairs
    // INSIDE the colonnade. Leave the two thresholds and rear aisle free.
    for (let i = 1; i < 10; i++) {
      const u = bays(i + 0.5), v = front - 1.27;
      put(m.dark, u, v, deck, 0.10, 0.715, 0.10);
      put(m.dark, u, v, deck, 0.56, 0.07, 0.54);
      put(m.timber, u, v, deck + 0.715, 0.90, 0.07, 0.78);
      for (const s of [-1, 1]) {
        put(m.timber, u + s * 0.68, v, deck + 0.40, 0.43, 0.08, 0.45);
        put(m.dark, u + s * 0.86, v, deck, 0.08, 0.80, 0.44);
        put(m.dark, u + s * 0.51, v, deck, 0.07, 0.40, 0.40);
      }
    }
    // Single-tapered eave instead of five stacked roofs sharing skylight
    // sidewalls. Notch above the shared boundary to clear all three locker bays.
    const u0 = -hL - 1.04, u1 = hL + 0.92, v0 = -hW - 0.78, v1 = hW + 1.22;
    const outer = [[u0,v1],[u1,v1],[u1,rear],[14.68,rear],[14.68,v0],[u0,v0]];
    const hole = [[-6.25,-1.73],[6.25,-1.73],[6.25,1.73],[-6.25,1.73]];
    const rings = orient([outer, hole].map(ring => ring.map(([u, v]) => f.P(u, v))));
    LMK.put(m.dark, ext(rings, 3.48, 3.65), fid);
    const fascia = ext(rings, 3.65, 4.58);
    const pos = fascia.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) < 4.50) continue;
      const dx = pos.getX(i) - f.cx, dz = pos.getZ(i) - f.cz;
      const u = dx * f.u[0] + dz * f.u[1], v = dx * f.v[0] + dz * f.v[1];
      if (Math.abs(u) < 7 && Math.abs(v) < 2) continue;
      const [x, z] = f.P(u - Math.sign(u) * 0.43, v - Math.sign(v) * 0.43);
      pos.setXYZ(i, x, 4.58, z);
    }
    fascia.computeVertexNormals();
    LMK.put(m.light, fascia, fid);
    for (const s of [-1, 1]) {
      put(m.white, 0, s * 1.85, 4.56, 12.98, 0.18, 0.24);
      put(m.white, s * 6.37, 0, 4.56, 0.24, 0.18, 3.46);
      put(m.steel, 0, s * 1.69, 3.52, 12.48, 1.06, 0.09);
      put(m.led, 0, s * 1.64, 3.50, 12.45, 0.07, 0.07);
      put(m.dark, s * 12.4, 0, 3.49, 0.075, 0.085, 15.4);
    }
    bed(0, 0, 11.86, 2.90, deck, 0.38);
    // Recessed blade/lightbox beside the entrance, not duplicate billboard
    // lettering on the short wall. Type-only miniature; no invented emblem.
    const blade = bays(1) - 0.62;
    put(m.dark, bays(1) - 0.28, front - 0.35, 2.53, 0.65, 0.10, 0.12);
    put(m.red, blade, front - 0.35, 2.12, 0.13, 0.82, 0.82);
    put(m.white, blade - 0.07, front - 0.35, 2.15, 0.042, 0.76, 0.76);
    for (const [s, base] of [['ON YOUR', 2.66], ['RIGHT', 2.37]]) {
      const [x,z] = f.P(blade - 0.095, front - 0.35);
      put3DText(LMK, m.dark, s, x, base, z, -f.u[0], -f.u[1], 0.096, 0.035, fid, 0.05, 0.01);
    }
    const awning = bays(2.5);
    put(m.light, awning, v1 - 0.13, 3.76, 7.16, 0.71, 0.37);
    const [x,z] = f.P(awning, v1 + 0.06);
    put3DText(LMK, m.dark, name, x, 3.85, z, ...f.v, 0.54, 0.09, fid, 0.08, 0.03);
    // Widen the outer-loop landing to both entries. Two short threshold
    // steps terminate at deck level. Front bed breaks by the east door.
    pad(m.paving, 0.35, hW + 2.01, 41.32, 3.8, floor);
    pad(m.paving, -13.4, -hW - 1.3, 13.4, 3.42, floor);
    link(bays(0.5), hW + 1.82, -2617.5, 3989, 2.45, 0.24); // w555817842
    link(bays(3.5), -hW - 2.8, -2590, 3981, 2.25, 0.24);  // w755282357
    for (const i of [0,10]) pad(m.stone, bays(i + 0.5), hW + 0.30, 2.64, 0.71, 0.36);
    pad(m.stone, bays(3.5), -hW - 0.20, 2.64, 0.80, 0.36);
    // Keep the NW sign visible from the stadium: the first planter is low,
    // the first canopy starts after the lettering, clear of both doors.
    bed(-11.95, hW + 4.7, 9.05, 1.78, 0.02, 0.38);
    for (const [u, length, sp] of [[-3.1,6.45,11],[3.7,5.65,3],[10.6,5.85,13]]) {
      bed(u, hW + 4.7, length, 1.78, 0.02, 0.38, sp);
      putBench(f, u, hW + 3.40, floor, 2.34, false, fid);
    }
    for (const u of [-16.9, -3.8, 6]) bed(u, -hW - 2.12, 3.88, 1.5, 0.025, 0.37);
    putSafeTree(...f.P(9, -hW - 5.1), 11, 0.90);
  };

  const locker = ({ fr: f, hL, hW }, fid) => {
    const { pad, put, link, bed } = host(f, fid);
    // Real cubbies recessed under the existing covered walk; the previous
    // locker showed two solid white rectangles.
    for (const side of [-1, 1]) {
      const u0 = -(hL * 1.16) * 0.18;
      const v = side * (hW * 0.46 + 0.72);
      const color = side > 0 ? m.red : m.dark;
      for (let c = -3; c <= 3; c++) put(color, u0 + c * 0.54, v, 0.52, 0.04, 1.75, 0.052);
      for (const y of [0.96,1.40,1.84]) put(color, u0, v + 0.03 * side, y, 4.28, 0.036, 0.05);
      put(m.dark, u0 + 0.27, v + side * 0.06, 1.10, 0.38, 0.52, 0.08);
      put(m.glass, u0 + 0.27, v + side * 0.12, 1.16, 0.31, 0.37, 0.061);
    }
    pad(m.paving, 3.35, -hW - 1.38, 13.7, 2.88, 0.293);
    pad(m.stone, 4.2, -hW - 0.36, 3.55, 0.62, 0.34);
    link(4.2, -hW - 2.3, -2567, 3994, 2.62, 0.24);
    bed(-0.6, -hW - 3.51, 4.35, 1.5, 0.02, 0.39);
    bed(8.32, -hW - 3.51, 2.6, 1.5, 0.02, 0.39);
    pad(m.paving, 2, hW + 1.09, 17, 2.51, 0.29);
    bed(1.5, hW + 3.1, 5.2, 1.61, 0.02, 0.39, 13);
    putBench(f, 1.5, hW + 1.81, 0.29, 2.64, false, fid);
  };

  const canteen = ({ fr: f, hW }, fid) => {
    const { put, pad, link, bed } = host(f, fid);
    // Forecourt between Tennis Indoor and w555817842. Existing counter run
    // faces the service lane. Open the east edge to the outdoor tables as well.
    const h = 0.258;
    pad(m.paving, 0, -hW - 6.2, 41.3, 11.3, h);
    pad(m.stone, 0, -hW - 1.09, 41.4, 0.92, 0.315);
    // Roof brackets, blue-tinted translucent lean-to, canopy rails.
    for (let i = 0; i < 8; i++) {
      const u = (i - 3.5) * 5.13;
      put(m.blueRoof, u, -hW - 1.49, 3.60, 5.10, 0.13, 3.66);
      put(m.steel, u - 2.56, -hW - 1.49, 3.46, 0.12, 0.15, 3.71);
      put(m.dark, u - 2.56, -hW - 3.03, h, 0.12, 3.22, 0.12);
      if (i === 5) {
        const facing = frame(f.cx, f.cz, f.a + Math.PI);
        host(facing, fid).entrance(-u, hW - 0.41, 0.38, 2.93);
      } else {
        put(m.steel, u, -hW + 0.22, 0.38, 3.97, 1, 0.82);
        put(m.timber, u, -hW + 0.08, 1.38, 4.13, 0.09, 0.89);
        put(i % 3 ? m.cream : m.clay, u, -hW + 0.36, 2.75, 3.93, 0.58, 0.19);
      }
    }
    put(m.dark, 20.51, -hW - 3.03, h, 0.12, 3.22, 0.12);
    put(m.dark, 0, -hW - 3.25, 3.51, 41.27, 0.24, 0.16);
    for (const [i, u] of [-16,-12,-8,-4,0,4,13.8,17.8].entries()) {
      const v = -hW - (i % 2 ? 7.32 : 6.84);
      put(m.dark, u, v, h, 0.12, 0.74, 0.12);
      put(m.cream, u, v, h + 0.73, 1.52, 0.09, 0.83);
      const colors = [m.red, m.blue, m.yellow, m.dark];
      for (const s of [-1, 1]) {
        const color = colors[(i + s + 1) % colors.length];
        const x = u + s * 1.06;
        put(color, x, v, h + 0.37, 0.4, 0.09, 0.39);
        for (const t of [-1,1]) put(color, x + t * 0.14, v, h, 0.07, 0.37, 0.36);
      }
    }
    for (const [u, sp] of [[-15.4,11],[-6.5,3],[2.7,11],[16.5,13]]) {
      bed(u, -hW - 12.35, 6.55, 2.05, 0.02, 0.40, sp);
      putBench(f, u, -hW - 10.85, h, 3.16, false, fid);
    }
    link(8.95, -hW - 11.34, -2898, 3972.5, 3.2, 0.222);
    pad(m.stone, 27.2, -10.45, 13.5, 4.09, 0.205);
    for (const s of [-1,1]) bed(27.4, -10.45 + s * 3.02, 7.2, 1.92, 0.12, 0.31, 11);
  };

  const pergola = ({ fr: f, hW }, fid) => {
    const { put, bed } = host(f, fid);
    for (const side of [-1, 1]) {
      // Roof slats crossing the primary frame, not just widely spaced purlins.
      for (let j = 1; j <= 6; j++) put(m.timber, 0, side * j * 0.42, 4.055, 36.36, 0.10, 0.15);
      for (const u of [-14, -3, 4, 14]) bed(u, side * (hW + 0.40), 3.22, 0.86, 0.28, 0.36);
    }
  };

  const south = ({ fr: f, hL, hW }, fid, west) => {
    const { put, pad, bed, link } = host(f, fid);
    const facing = frame(f.cx, f.cz, f.a - Math.PI / 2);
    host(facing, fid).entrance(0, hL - 0.28, 0.36, 2.75);
    const d = hL + 1.54;
    pad(m.paving, d, 0, 2.13, 2 * hW + 0.15, 0.278);
    pad(m.stone, hL + 0.78, 0, 0.64, 3.52, 0.318);
    if (west) link(hL + 2.24, 0, -2797.4, 4076.9, 2.45, 0.23);
    else link(hL + 2.22, 0, -2784, 4077.7, 2.45, 0.23);
    for (const side of [-1,1]) {
      bed(d, side * (hW - 0.88), 1.23, 1.65, 0.278, 0.29);
      for (let i = -2; i <= 2; i++) put(m.light, i * hL * 0.32, side * (hW - 0.27), 0.36, 0.19, 3.17, 0.42);
      put(m.dark, 0, side * (hW + 0.37), 3.85, 2 * hL + 0.74, 0.14, 0.125);
    }
    put(m.dark, 0, 0, 5.195, 2 * (hL - hW) + 0.36, 0.14, 0.16);
    if (west) {
      pad(m.paving, 0.28, hW + 1.91, 2 * hL + 1.1, 2.9, 0.266);
      bed(-0.5, hW + 2.91, 6.93, 1.15, 0.266, 0.32);
      putBench(f, -0.5, hW + 1.95, 0.266, 3.18, false, fid);
    } else {
      bed(-0.15, -hW - 2.8, 6.36, 1.89, 0.02, 0.36, 3);
    }
  };
  return { cafe, locker, canteen, pergola, south };
}
